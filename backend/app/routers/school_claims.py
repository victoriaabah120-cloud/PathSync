"""Teachers claim what they teach; the administrator approves in one tap.

A claim is an ordinary src_assignments row with status pending. Approving flips it to
active, which is the same row the score sheet, compilation and dashboard already read,
so nothing downstream needed changing. Form-teacher claims are requests too: that role
reviews and publishes a whole class, so only an administrator can grant it.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from ..auth import get_supabase
from ..school_schemas import ClaimDecision, TeacherClaimCreate
from ..school_service import audit
from ..school_tenancy import first_row, rows
from ..school_tenancy import SchoolContext, get_school_context, require_admin, require_teacher

router = APIRouter(tags=["school-claims"])


def _missing_status_column(error: Exception) -> bool:
    text = str(error).lower()
    return "status" in text and ("column" in text or "schema cache" in text)


@router.get("/schools/me/teacher/claim-options")
def claim_options(ctx: SchoolContext = Depends(require_teacher)):
    """The classes and their subjects a teacher may claim in this school."""
    db = get_supabase()
    classes = rows(
        db.table("src_classes").select("id,name,level").eq("school_id", ctx.school_id).order("name")
    )
    links = rows(db.table("src_class_subjects").select("*").eq("school_id", ctx.school_id))
    subjects = {s["id"]: s for s in rows(db.table("src_subjects").select("*").eq("school_id", ctx.school_id))}
    mine = rows(
        db.table("src_assignments").select("*").eq("school_id", ctx.school_id).eq("member_id", ctx.member["id"])
    )
    by_class = {}
    for link in links:
        subject = subjects.get(link.get("subject_id"))
        if not subject:
            continue
        by_class.setdefault(link["class_id"], []).append(
            {"id": subject["id"], "name": subject["name"], "code": subject.get("code") or ""}
        )
    for items in by_class.values():
        items.sort(key=lambda item: item["name"])
    return {
        "classes": [{"id": c["id"], "name": c["name"], "level": c.get("level") or "", "subjects": by_class.get(c["id"], [])} for c in classes],
        "claims": [
            {
                "id": a["id"],
                "kind": a["kind"],
                "class_id": a["class_id"],
                "subject_id": a.get("subject_id"),
                "status": a.get("status") or "active",
            }
            for a in mine
        ],
    }


@router.post("/schools/me/teacher/claims")
def submit_claims(body: TeacherClaimCreate, ctx: SchoolContext = Depends(require_teacher)):
    """Save what the teacher says they teach, as pending rows awaiting approval."""
    db = get_supabase()
    classes = {c["id"] for c in rows(db.table("src_classes").select("id").eq("school_id", ctx.school_id))}
    links = rows(db.table("src_class_subjects").select("*").eq("school_id", ctx.school_id))
    offered = {(link["class_id"], link["subject_id"]) for link in links}

    wanted: list[dict] = []
    for item in body.claims:
        if item.class_id not in classes:
            raise HTTPException(status_code=422, detail="That class is not in this school.")
        if item.kind == "subject":
            if not item.subject_id:
                raise HTTPException(status_code=422, detail="Choose a subject for a subject claim.")
            if (item.class_id, item.subject_id) not in offered:
                raise HTTPException(status_code=422, detail="That subject is not taught in this class.")
            wanted.append({"class_id": item.class_id, "subject_id": item.subject_id, "kind": "subject"})
        else:
            wanted.append({"class_id": item.class_id, "subject_id": None, "kind": "form"})

    existing = rows(
        db.table("src_assignments").select("*").eq("school_id", ctx.school_id).eq("member_id", ctx.member["id"])
    )
    seen = {(a["class_id"], a.get("subject_id"), a["kind"]) for a in existing}
    created = []
    try:
        for item in wanted:
            key = (item["class_id"], item["subject_id"], item["kind"])
            if key in seen:
                continue
            created.append(
                first_row(
                    db.table("src_assignments")
                    .insert(
                        {
                            "school_id": ctx.school_id,
                            "session_id": body.session_id,
                            "member_id": ctx.member["id"],
                            "class_id": item["class_id"],
                            "subject_id": item["subject_id"],
                            "kind": item["kind"],
                            "status": "pending",
                        }
                    )
                    .execute()
                    .data
                )
            )
            seen.add(key)
    except Exception as error:
        if _missing_status_column(error):
            raise HTTPException(
                status_code=503,
                detail="Claims need the assignment status column. Run the 2026-11-30-teacher-claims migration.",
            )
        raise
    if created:
        audit(db, ctx, "claims_submitted", detail={"count": len(created)})
    return {"claims": created, "pending": len(created)}


@router.get("/schools/me/claims")
def list_claims(ctx: SchoolContext = Depends(require_admin)):
    """Everything waiting for the administrator, grouped by teacher."""
    db = get_supabase()
    members = {
        m["id"]: m
        for m in rows(
            db.table("src_school_members").select("*").eq("school_id", ctx.school_id).eq("role", "teacher")
        )
    }
    pending_members = [
        {"id": m["id"], "name": m.get("full_name") or m.get("invited_email") or "Teacher", "email": m.get("invited_email"), "user_id": m.get("user_id"), "status": m.get("status")}
        for m in members.values()
        if m.get("status") == "invited" and not m.get("user_id")
    ]
    assignments = rows(db.table("src_assignments").select("*").eq("school_id", ctx.school_id))
    classes = {c["id"]: c["name"] for c in rows(db.table("src_classes").select("*").eq("school_id", ctx.school_id))}
    subjects = {s["id"]: s["name"] for s in rows(db.table("src_subjects").select("*").eq("school_id", ctx.school_id))}

    grouped: dict[str, dict] = {}
    for row in assignments:
        if (row.get("status") or "active") != "pending":
            continue
        member = members.get(row["member_id"])
        if not member:
            continue
        bucket = grouped.setdefault(
            row["member_id"],
            {
                "member_id": row["member_id"],
                "name": member.get("full_name") or member.get("invited_email") or "Teacher",
                "email": member.get("invited_email"),
                "claims": [],
            },
        )
        bucket["claims"].append(
            {
                "id": row["id"],
                "kind": row["kind"],
                "class_id": row["class_id"],
                "class_name": classes.get(row["class_id"]) or "Class",
                "subject_id": row.get("subject_id"),
                "subject_name": subjects.get(row.get("subject_id")) if row.get("subject_id") else None,
            }
        )
    return {"pending_teachers": pending_members, "groups": list(grouped.values())}


@router.post("/schools/me/claims/decide")
def decide_claims(body: ClaimDecision, ctx: SchoolContext = Depends(require_admin)):
    db = get_supabase()
    if not body.claim_ids:
        raise HTTPException(status_code=422, detail="Choose at least one claim.")
    wanted = set(body.claim_ids)
    mine = rows(db.table("src_assignments").select("*").eq("school_id", ctx.school_id))
    mine = [a for a in mine if a["id"] in wanted]
    if len(mine) != len(wanted):
        raise HTTPException(status_code=404, detail="One of those claims is not in this school.")
    status = "active" if body.decision == "approve" else "declined"
    updated = 0
    for row in mine:
        db.table("src_assignments").update({"status": status}).eq("id", row["id"]).execute()
        updated += 1
    audit(db, ctx, "claims_" + status, detail={"count": updated})
    return {"updated": updated, "status": status}
