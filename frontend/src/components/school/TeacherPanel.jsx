import { useState } from "react";
import { EmptyState, SectionCard, SectionTitle, humanise } from "./SchoolKit.jsx";

const SITE = "https://pathsync-frontend-ddee.onrender.com";
const input =
  "w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2.5 font-body-md text-body-md text-on-surface outline-none focus:border-secondary";

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1 block font-label-md text-label-md text-on-surface-variant">{label}</span>
      {children}
      {hint && <span className="mt-1 block font-label-sm text-label-sm text-on-surface-variant/70">{hint}</span>}
    </label>
  );
}

export default function TeacherPanel({ teachers, claims, busy, onCreate, onDecide }) {
  const [form, setForm] = useState({ full_name: "", email: "" });
  const [copied, setCopied] = useState("");
  const groups = claims?.groups || [];
  const notJoined = teachers.filter((item) => item.status === "invited" || !item.user_id);

  async function copyMessage(email, name) {
    const text = `Hello ${name || ""}, please join our school on PathSync. Go to ${SITE} and sign up with this email address: ${email}. You will be added to the school automatically.`;
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopied(email);
    } catch {
      setCopied("");
    }
  }

  return (
    <>
      <SectionCard>
        <SectionTitle icon="badge" title="Add a teacher" note="Name and email is all we need" />
        <form
          className="mt-3 space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (form.full_name.trim().length < 2 || !form.email.trim()) return;
            const ok = await onCreate({ full_name: form.full_name.trim(), email: form.email.trim(), session_id: "", class_ids: [], subject_ids: [], form_class_ids: [] });
            if (ok) setForm({ full_name: "", email: "" });
          }}
        >
          <Field label="Teacher's name">
            <input className={input} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Mr Bello" />
          </Field>
          <Field label="Email address" hint="They sign up with this exact email and join your school automatically.">
            <input className={input} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="bello@school.com" />
          </Field>
          <button type="submit" disabled={busy === "teacher" || form.full_name.trim().length < 2 || !form.email.trim()} className="h-11 w-full rounded-xl bg-secondary font-label-lg text-label-lg text-on-secondary disabled:opacity-50">
            Add teacher
          </button>
        </form>
      </SectionCard>

      {notJoined.length > 0 && (
        <SectionCard>
          <SectionTitle icon="hourglass_top" title="Not joined yet" note={`${notJoined.length} waiting`} />
          <ul className="mt-3 divide-y divide-white/5">
            {notJoined.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-body-md text-body-md text-on-surface">{item.full_name || item.invited_email}</p>
                  <p className="truncate font-label-sm text-label-sm text-on-surface-variant">{item.invited_email || item.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyMessage(item.invited_email || item.email, item.full_name)}
                  className="shrink-0 rounded-xl border border-outline-variant px-3 py-2 font-label-md text-label-md text-on-surface"
                >
                  {copied === (item.invited_email || item.email) ? "Copied" : "Copy message"}
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {groups.length > 0 && (
        <SectionCard>
          <SectionTitle icon="approval" title="Waiting for your approval" note={`${groups.length} teacher${groups.length > 1 ? "s" : ""}`} />
          <ul className="mt-3 space-y-3">
            {groups.map((group) => (
              <li key={group.member_id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="font-body-md text-body-md text-on-surface">{group.name}</p>
                <p className="mt-0.5 font-label-sm text-label-sm text-on-surface-variant">
                  {group.claims
                    .map((claim) =>
                      claim.kind === "form" ? `Form teacher, ${claim.class_name}` : `${claim.subject_name} · ${claim.class_name}`
                    )
                    .join(" · ")}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    disabled={busy === `approve-${group.member_id}`}
                    onClick={() => onDecide(group.claims.map((claim) => claim.id), "approve")}
                    className="rounded-xl bg-secondary px-3 py-2 font-label-md text-label-md text-on-secondary disabled:opacity-50"
                  >
                    Approve all
                  </button>
                  <button
                    type="button"
                    disabled={busy === `approve-${group.member_id}`}
                    onClick={() => onDecide(group.claims.map((claim) => claim.id), "decline")}
                    className="rounded-xl border border-outline-variant px-3 py-2 font-label-md text-label-md text-on-surface disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <SectionCard>
        <SectionTitle icon="groups" title="Teachers" note={`${teachers.length} on record`} />
        {teachers.length === 0 ? (
          <EmptyState icon="badge" title="No teachers yet">
            Add a teacher above with their name and email. They choose their classes and subjects themselves.
          </EmptyState>
        ) : (
          <ul className="mt-3 divide-y divide-white/5">
            {teachers.map((item) => (
              <li key={item.id} className="py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate font-body-md text-body-md text-on-surface">
                    {item.full_name || item.name || item.invited_email}
                  </p>
                  <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 font-label-sm text-label-sm text-on-surface-variant">
                    {item.status === "active" ? "Joined" : humanise(item.status || "invited")}
                  </span>
                </div>
                <p className="mt-0.5 font-label-sm text-label-sm text-on-surface-variant">
                  {(item.responsibilities || []).length
                    ? item.responsibilities
                        .map((duty) =>
                          duty.kind === "form"
                            ? `Form teacher, ${duty.class_name}`
                            : `${duty.subject_name} · ${duty.class_name}`
                        )
                        .join(" · ")
                    : "No classes or subjects yet"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </>
  );
}
