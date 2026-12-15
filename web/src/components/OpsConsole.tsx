"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { CaseEvent, CaseRow } from "@/lib/types";
import { Check, Clock, MapPin, Globe } from "./icons";

const STATUS_ORDER = ["NEW", "TRIAGED", "PROVIDER_MATCHED", "PROVIDER_CONFIRMED", "EN_ROUTE", "ARRIVED", "ESCALATED_EMERGENCY", "CLOSED", "ABANDONED"];
const OUTCOMES = [
  { v: "seen", l: "Seen by a doctor" },
  { v: "referred_er", l: "Referred to ER" },
  { v: "emergency", l: "Emergency" },
  { v: "no_show", l: "Did not show up" },
  { v: "self_resolved", l: "Got better on their own" },
  { v: "unreachable", l: "Could not reach them" },
];

function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return `${h} h ago`;
}

export default function OpsConsole({ initialCases, initialCursor, staff }: { initialCases: CaseRow[]; initialCursor?: string | null; staff: { id: string; display_name: string; role: string }[] }) {
  const router = useRouter();
  const [cases, setCases] = useState<CaseRow[]>(initialCases);
  const [nextCursor, setNextCursor] = useState<string | null>(initialCursor ?? null);
  const [loadingMore, setLoadingMore] = useState(false);

  // Live-ish board (scale wave 2): refresh the first page every 30 s while the tab is
  // visible, and merge it into local state so loaded older pages and the open case stay put.
  useEffect(() => {
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") router.refresh();
    }, 30_000);
    return () => clearInterval(t);
  }, [router]);

  useEffect(() => {
    setCases((prev) => {
      const map = new Map(prev.map((c) => [c.id, c]));
      for (const c of initialCases) map.set(c.id, { ...(map.get(c.id) ?? {}), ...c } as CaseRow);
      return [...map.values()].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    });
  }, [initialCases]);

  async function loadOlder() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const { loadMoreCasesAction } = await import("@/app/actions");
      const res = await loadMoreCasesAction(nextCursor);
      if (res.ok) {
        setCases((prev) => {
          const seen = new Set(prev.map((c) => c.id));
          return [...prev, ...res.cases.filter((c) => !seen.has(c.id))];
        });
        setNextCursor(res.nextCursor);
      }
    } catch { /* keep the button for a retry */ }
    setLoadingMore(false);
  }
  const [filter, setFilter] = useState<string>("active");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [events, setEvents] = useState<CaseEvent[] | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [outcome, setOutcome] = useState("seen");
  const [note, setNote] = useState("");
  const [facilityQuery, setFacilityQuery] = useState("");
  const [facilityHits, setFacilityHits] = useState<{ id: string; name_en: string }[]>([]);
  const [staffId, setStaffId] = useState(staff.find((s) => s.role === "coordinator")?.id ?? staff[0]?.id ?? "");
  const [outreach, setOutreach] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    let list = cases;
    if (filter === "active") list = list.filter((c) => !["CLOSED", "ABANDONED"].includes(c.status));
    else if (filter === "emergency") list = list.filter((c) => c.status === "ESCALATED_EMERGENCY");
    else if (filter === "new") list = list.filter((c) => c.status === "NEW");
    else if (filter === "closed") list = list.filter((c) => ["CLOSED", "ABANDONED"].includes(c.status));
    return [...list].sort((a, b) => {
      const sa = STATUS_ORDER.indexOf(a.status), sb = STATUS_ORDER.indexOf(b.status);
      if (sa !== sb) return sa - sb;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [cases, filter]);

  const selected = cases.find((c) => c.id === selectedId) ?? null;

  async function openCase(id: string) {
    setSelectedId(id);
    setEvents(null);
    setLoadingDetail(true);
    setErr(null); setMsg(null);
    try {
      const { opsCaseDetailAction } = await import("@/app/actions");
      const res = await opsCaseDetailAction(id);
      if (res.ok) setEvents(res.case.events);
    } catch { setErr("Could not load the case"); }
    setLoadingDetail(false);
  }

  async function transition(to: string, extra?: { facilityId?: string | null; outcomeCode?: string | null; note?: string }) {
    if (!selected) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      const { staffTransitionAction } = await import("@/app/actions");
      const res = await staffTransitionAction({
        caseId: selected.id, to: to as "TRIAGED", staffId: staffId || undefined,
        facilityId: extra?.facilityId ?? null, outcomeCode: (extra?.outcomeCode ?? null) as "seen" | null, note: extra?.note,
      });
      if (!res.ok) { setErr(res.error); setBusy(false); return; }
      setCases((prev) => prev.map((c) => c.id === selected.id ? { ...c, status: to } : c));
      setMsg(`Case moved to ${to.replace("_", " ")}`);
      await openCase(selected.id);
      router.refresh();
    } catch {
      setErr("Action failed");
    }
    setBusy(false);
  }

  async function claim() {
    if (!selected) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      const { claimCaseAction } = await import("@/app/actions");
      const res = await claimCaseAction(selected.id, staffId || undefined);
      if (!res.ok) { setErr(res.error); await openCase(selected.id); setBusy(false); return; }
      setCases((prev) => prev.map((c) => c.id === selected.id ? { ...c, assigned_to: staffId, assigned_name: res.staffName } : c));
      setMsg(`Claimed by ${res.staffName}`);
      await openCase(selected.id);
      router.refresh();
    } catch { setErr("Could not claim the case"); }
    setBusy(false);
  }

  async function release() {
    if (!selected) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      const { releaseCaseAction } = await import("@/app/actions");
      const res = await releaseCaseAction(selected.id, staffId || undefined);
      if (!res.ok) { setErr(res.error); setBusy(false); return; }
      setCases((prev) => prev.map((c) => c.id === selected.id ? { ...c, assigned_to: null, assigned_name: null } : c));
      setMsg("Case released — anyone can claim it now");
      await openCase(selected.id);
      router.refresh();
    } catch { setErr("Could not release the case"); }
    setBusy(false);
  }

  async function addNote() {
    if (!selected || !note.trim()) return;
    setBusy(true); setErr(null);
    try {
      const { opsAddNoteAction } = await import("@/app/actions");
      const res = await opsAddNoteAction(selected.id, note.trim());
      if (!res.ok) { setErr(res.error); setBusy(false); return; }
      setNote("");
      await openCase(selected.id);
    } catch { setErr("Could not add note"); }
    setBusy(false);
  }

  async function searchFacilities(q: string) {
    setFacilityQuery(q);
    if (q.trim().length < 2) { setFacilityHits([]); return; }
    try {
      const { opsSearchFacilitiesAction } = await import("@/app/actions");
      const res = await opsSearchFacilitiesAction(q.trim());
      if (res.ok) setFacilityHits(res.facilities);
    } catch { /* ignore */ }
  }

  const nextActions: Record<string, { to: string; label: string; primary?: boolean }[]> = {
    NEW: [{ to: "TRIAGED", label: "Accept case", primary: true }, { to: "ESCALATED_EMERGENCY", label: "Escalate to emergency" }, { to: "ABANDONED", label: "Close as unresolved" }],
    TRIAGED: [{ to: "PROVIDER_MATCHED", label: "Match a provider", primary: true }, { to: "ESCALATED_EMERGENCY", label: "Escalate to emergency" }, { to: "ABANDONED", label: "Close as unresolved" }],
    PROVIDER_MATCHED: [{ to: "PROVIDER_CONFIRMED", label: "Provider confirmed", primary: true }, { to: "PROVIDER_MATCHED", label: "Change provider" }, { to: "ESCALATED_EMERGENCY", label: "Escalate to emergency" }],
    PROVIDER_CONFIRMED: [{ to: "EN_ROUTE", label: "Mark en route", primary: true }, { to: "ARRIVED", label: "Mark arrived" }, { to: "ESCALATED_EMERGENCY", label: "Escalate to emergency" }],
    EN_ROUTE: [{ to: "ARRIVED", label: "Mark arrived", primary: true }, { to: "ESCALATED_EMERGENCY", label: "Escalate to emergency" }],
    ARRIVED: [{ to: "CLOSED", label: "Close with outcome", primary: true }],
    ESCALATED_EMERGENCY: [{ to: "CLOSED", label: "Close with outcome", primary: true }],
  };

  return (
    <div className="ops-grid">
      {/* left: case list */}
      <section aria-label="Cases">
        <div className="chips" style={{ marginBottom: 10 }}>
          {[["active", "Active"], ["new", "New"], ["emergency", "Emergency"], ["closed", "Closed"], ["all", "All"]].map(([k, l]) => (
            <button key={k} className={`chip ${filter === k ? "on" : ""}`} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {filtered.length === 0 && <div className="card h-muted small">No cases in this view.</div>}
        <div className="row between wrap" style={{ marginBottom: 8 }}>
          <span className="tiny h-muted">Showing {filtered.length} of {cases.length} loaded</span>
          {nextCursor && (
            <button className="chip" onClick={loadOlder} disabled={loadingMore}>{loadingMore ? "Loading…" : "Load older cases"}</button>
          )}
        </div>
        <div className="stack">
          {filtered.map((c) => (
            <button key={c.id} className={`case-row ${selectedId === c.id ? "active" : ""}`} onClick={() => openCase(c.id)}>
              <div className="row between" style={{ marginBottom: 4 }}>
                <span className={`status-chip ${c.status}`}>{c.status.replace(/_/g, " ")}</span>
                <span className="tiny h-muted">{ago(c.created_at)}</span>
              </div>
              <div className="strong small">{c.city_name} · {c.need} · {c.language}</div>
              <div className="tiny h-muted">
                {c.facility_name ? c.facility_name : "No provider yet"} {c.assigned_name ? `· ${c.assigned_name}` : "· unassigned"}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* right: case detail */}
      <section aria-label="Case detail">
        {!selected && (
          <div className="card h-muted" style={{ padding: 28 }}>
            Select a case on the left to see its timeline, act on it, and move it through the pipeline.
          </div>
        )}
        {selected && (
          <div className="card stack">
            <div className="row between wrap">
              <div>
                <div className="row" style={{ gap: 8 }}>
                  <h2 style={{ margin: 0, fontSize: 19 }}>{selected.city_name} · {selected.need}</h2>
                  <span className={`status-chip ${selected.status}`}>{selected.status.replace(/_/g, " ")}</span>
                  {selected.sla_breached && <span className="badge warn">SLA breached</span>}
                </div>
                <div className="tiny h-muted mt1">
                  <Clock width={12} height={12} style={{ verticalAlign: -1 }} /> opened {ago(selected.created_at)} · <Globe width={12} height={12} style={{ verticalAlign: -1 }} /> {selected.language} · <MapPin width={12} height={12} style={{ verticalAlign: -1 }} /> {selected.channel}
                </div>
              </div>
              <label className="row" style={{ gap: 6 }}>
                <span className="tiny h-muted">Acting as</span>
                <select className="input" style={{ minHeight: 38, padding: "6px 8px", width: "auto" }} value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.display_name}</option>)}
                </select>
              </label>
            </div>

            {/* claim state (scale wave 1): one case, one coordinator */}
            {!["CLOSED", "ABANDONED"].includes(selected.status) && (
              <div className="row between wrap" style={{ gap: 8 }}>
                {!selected.assigned_to && (
                  <>
                    <span className="badge warn">Unclaimed</span>
                    <button className="btn sm" onClick={claim} disabled={busy}>Claim case</button>
                  </>
                )}
                {selected.assigned_to && selected.assigned_to === staffId && (
                  <>
                    <span className="badge brand">You hold this case</span>
                    <button className="btn sm secondary" onClick={release} disabled={busy}>Release</button>
                  </>
                )}
                {selected.assigned_to && selected.assigned_to !== staffId && (
                  <span className="badge neutral">Claimed by {selected.assigned_name ?? "another coordinator"}</span>
                )}
              </div>
            )}

            {msg && <div className="note info small" role="status">{msg}</div>}
            {err && <div className="note danger small" role="alert">{err}</div>}

            {/* actions */}
            {nextActions[selected.status] && (
              <div className="stack">
                <div className="tiny strong h-muted" style={{ textTransform: "uppercase", letterSpacing: ".05em" }}>Actions</div>
                {selected.status === "TRIAGED" && (
                  <div className="muted-box stack">
                    <label className="field" style={{ marginBottom: 4 }}>
                      <span>Find a provider to match</span>
                      <input className="input" placeholder="Search clinics by name…" value={facilityQuery} onChange={(e) => searchFacilities(e.target.value)} />
                    </label>
                    {facilityHits.length > 0 && (
                      <div className="stack" style={{ maxHeight: 160, overflow: "auto" }}>
                        {facilityHits.map((f) => (
                          <button key={f.id} className="btn sm secondary" style={{ justifyContent: "space-between" }} onClick={() => transition("PROVIDER_MATCHED", { facilityId: f.id })} disabled={busy}>
                            {f.name_en}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {selected.status === "CLOSED" ? null : (
                  <div className="btn-row wrap">
                    {nextActions[selected.status].filter((a) => a.to !== "PROVIDER_MATCHED" || selected.status !== "TRIAGED").map((a) => (
                      a.to === "CLOSED" ? (
                        <span key={a.to} className="row grow" style={{ gap: 8 }}>
                          <select className="input" style={{ minHeight: 46 }} value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Outcome">
                            {OUTCOMES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
                          </select>
                          <button className="btn sm" onClick={() => transition("CLOSED", { outcomeCode: outcome })} disabled={busy}><Check width={15} height={15} /> {a.label}</button>
                        </span>
                      ) : (
                        <button key={a.to + a.label} className={`btn sm ${a.primary ? "" : "secondary"}`} onClick={() => transition(a.to)} disabled={busy}>{a.label}</button>
                      )
                    ))}
                  </div>
                )}
              </div>
            )}

            <hr className="divider" />

            {/* outreach / register */}
            <details>
              <summary className="strong small" style={{ cursor: "pointer" }}>Outreach script & notes</summary>
              <div className="muted-box small mt1">
                <strong>Script — call the clinic:</strong> &ldquo;Hi, this is CareCompass. A traveller with {selected.need} needs to be seen{' '}
                {selected.language === "en" ? "and speaks English" : `and prefers ${selected.language}`}. Can you see them in the next 30 minutes, and is someone on duty who speaks it?
                What will the consultation cost?&rdquo;
              </div>
              <div className="row mt1" style={{ gap: 8 }}>
                <input className="input grow" placeholder="Add a case note (coordinator log)…" value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} />
                <button className="btn sm secondary" onClick={addNote} disabled={busy || !note.trim()}>Add note</button>
              </div>
            </details>

            {/* timeline */}
            <div>
              <div className="tiny strong h-muted" style={{ textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 8 }}>Timeline</div>
              {loadingDetail && <div className="spinner" />}
              {events && (
                <ol className="timeline">
                  {events.map((e) => (
                    <li key={e.id}>
                      <div className="ev">{e.type.replace(/_/g, " ")}{e.payload && Object.keys(e.payload).length > 0 ? <span className="h-muted" style={{ fontWeight: 500 }}> · {String((e.payload as Record<string, unknown>).note ?? (e.payload as Record<string, unknown>).facility ?? (e.payload as Record<string, unknown>).coordinator ?? "")}</span> : null}</div>
                      <div className="when">{new Date(e.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" })} IST · {e.actor_type}</div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
