import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Loader from "../../components/Loader.jsx";
import { EmptyState, ErrorNote, Notice, SectionCard, SectionTitle } from "../../components/school/SchoolKit.jsx";
import { getClaimOptions, listSessions, submitClaims } from "../../services/schoolApi.js";

export default function TeacherSetup() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [classes, setClasses] = useState([]);
  const [sessionId, setSessionId] = useState("");
  const [picked, setPicked] = useState({});

  useEffect(() => {
    let alive = true;
    Promise.all([getClaimOptions(), listSessions().catch(() => null)])
      .then(([options, sessions]) => {
        if (!alive) return;
        setClasses(options?.classes || []);
        const list = sessions?.sessions || [];
        setSessionId((list.find((item) => item.is_current) || list[0] || {}).id || "");
        const current = {};
        for (const claim of options?.claims || []) {
          if (claim.status === "pending") continue;
          current[claim.class_id] = current[claim.class_id] || { subjects: [], form: false };
          if (claim.kind === "form") current[claim.class_id].form = true;
          else current[claim.class_id].subjects.push(claim.subject_id);
        }
        setPicked(current);
      })
      .catch((loadError) => alive && setError(loadError.message || "Your classes could not be loaded."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  function toggleSubject(classId, subjectId) {
    setPicked((current) => {
      const entry = current[classId] || { subjects: [], form: false };
      const subjects = entry.subjects.includes(subjectId)
        ? entry.subjects.filter((id) => id !== subjectId)
        : [...entry.subjects, subjectId];
      return { ...current, [classId]: { ...entry, subjects } };
    });
  }

  function toggleForm(classId) {
    setPicked((current) => {
      const entry = current[classId] || { subjects: [], form: false };
      return { ...current, [classId]: { ...entry, form: !entry.form } };
    });
  }

  const claims = Object.entries(picked).flatMap(([classId, entry]) => [
    ...entry.subjects.map((subjectId) => ({ class_id: classId, subject_id: subjectId, kind: "subject" })),
    ...(entry.form ? [{ class_id: classId, subject_id: null, kind: "form" }] : []),
  ]);

  async function save() {
    setSaving(true);
    setError("");
    try {
      const result = await submitClaims({ session_id: sessionId, claims });
      setNotice(
        result?.pending
          ? `${result.pending} saved. Your school administrator will approve them.`
          : "Nothing new to save."
      );
      setTimeout(() => navigate("/school/teacher"), 1400);
    } catch (saveError) {
      setError(saveError.message || "Those choices could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loader text="Loading your classes..." />;
  if (error && classes.length === 0) return <ErrorNote message={error} onRetry={() => window.location.reload()} />;

  return (
    <div className="flex flex-col gap-space-md">
      <div>
        <h1 className="font-headline-sm text-headline-sm font-bold text-on-surface">What do you teach?</h1>
        <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
          Tick the subjects you teach in each class. Your administrator approves them, then your score sheets appear.
        </p>
      </div>
      {notice && <Notice>{notice}</Notice>}
      {error && <Notice>{error}</Notice>}
      {classes.length === 0 && (
        <SectionCard>
          <EmptyState icon="groups" title="No classes yet">
            Your school has not created any classes. Ask the administrator to add them first.
          </EmptyState>
        </SectionCard>
      )}

      {classes.map((klass) => {
        const entry = picked[klass.id] || { subjects: [], form: false };
        return (
          <SectionCard key={klass.id}>
            <SectionTitle icon="groups" title={klass.name} note={klass.level} />
            {klass.subjects.length === 0 ? (
              <p className="mt-2 font-body-sm text-body-sm text-on-surface-variant">
                No subjects have been added to this class yet.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {klass.subjects.map((subject) => {
                  const on = entry.subjects.includes(subject.id);
                  return (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() => toggleSubject(klass.id, subject.id)}
                      aria-pressed={on}
                      className={`rounded-full px-3 py-1.5 font-label-md text-label-md transition-colors ${
                        on ? "bg-secondary text-on-secondary" : "border border-outline-variant text-on-surface"
                      }`}
                    >
                      {subject.name}
                    </button>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              onClick={() => toggleForm(klass.id)}
              aria-pressed={entry.form}
              className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2 font-label-md text-label-md ${
                entry.form ? "bg-white/15 text-on-surface" : "border border-outline-variant text-on-surface-variant"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">{entry.form ? "check_box" : "check_box_outline_blank"}</span>
              Ask to be form teacher of {klass.name}
            </button>
          </SectionCard>
        );
      })}

      {classes.length > 0 && (
        <button
          type="button"
          onClick={save}
          disabled={saving || claims.length === 0}
          className="h-12 rounded-xl bg-secondary font-label-lg text-label-lg text-on-secondary disabled:opacity-50"
        >
          {saving ? "Saving..." : `Save my ${claims.length} choice${claims.length === 1 ? "" : "s"}`}
        </button>
      )}
    </div>
  );
}
