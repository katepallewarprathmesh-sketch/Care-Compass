import Link from "next/link";
import { notFound } from "next/navigation";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import { getCase } from "@/lib/queries";
import CaseActions from "@/components/CaseActions";
import HandoffBuilder from "@/components/HandoffBuilder";
import PostVisitForm from "@/components/PostVisitForm";
import { MapPin, Phone, Nurse, Check, Clock, Globe, Warning } from "@/components/icons";

export const dynamic = "force-dynamic";

const EVENT_LABEL: Record<string, string> = {
  CASE_CREATED: "You asked for help",
  COORDINATOR_ACCEPTED: "A coordinator picked up your case",
  PROVIDER_MATCHED: "A clinic was shortlisted for you",
  PROVIDER_CONFIRMED: "The clinic confirmed they will see you",
  EN_ROUTE: "You marked yourself en route",
  ARRIVED: "You arrived at the clinic",
  ESCALATED_EMERGENCY: "Escalated to emergency services",
  CLOSED: "Case closed",
  ABANDONED: "Case closed — you didn't need us in the end",
  HANDOFF_PACK_CREATED: "Handoff pack created for the clinic",
  NOTE_ADDED: "Coordinator added a note",
};

const STATUS_LABEL: Record<string, string> = {
  NEW: "Looking for a coordinator…",
  TRIAGED: "A coordinator is on your case",
  PROVIDER_MATCHED: "Coordinator found a place — confirming",
  PROVIDER_CONFIRMED: "Confirmed — head to the clinic",
  EN_ROUTE: "On your way",
  ARRIVED: "You've arrived — take care",
  ESCALATED_EMERGENCY: "Emergency — call now",
  CLOSED: "Closed",
  ABANDONED: "Closed",
};

const ACTIVE_STEPS = ["NEW", "TRIAGED", "PROVIDER_MATCHED", "PROVIDER_CONFIRMED", "EN_ROUTE", "ARRIVED"];
const STEP_SHORT: Record<string, string> = { NEW: "Asked", TRIAGED: "Triaged", PROVIDER_MATCHED: "Matched", PROVIDER_CONFIRMED: "Confirmed", EN_ROUTE: "En route", ARRIVED: "Arrived" };

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
}
function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
}

export default async function CasePage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ via?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const c = await getCase(id).catch(() => null);
  if (!c) notFound();

  const stepIndex = ACTIVE_STEPS.indexOf(c.status);
  const isClosed = c.status === "CLOSED" || c.status === "ABANDONED";
  const isEmergency = c.status === "ESCALATED_EMERGENCY";
  const arrivedAt = c.events.find((e) => e.type === "ARRIVED")?.created_at;
  const canPostVisit = arrivedAt || isClosed;
  const langLabel = ({ en: "English", hi: "Hindi", ta: "Tamil", ru: "Russian", mr: "Marathi" } as Record<string, string>)[c.language] ?? c.language;

  return (
    <>
      <EmergencyBar />
      <AppBar title="Your case" back="/" />
      <main className="wrap page">
        {isEmergency ? (
          <div className="card stack" style={{ borderColor: "var(--danger)", background: "var(--danger-soft)" }}>
            <h2 style={{ margin: 0, color: "var(--danger)" }}>This is an emergency</h2>
            <p className="small strong mb0">Call 112 now. Your coordinator has been told.</p>
            <a href="tel:112" className="btn danger"><Phone width={18} height={18} /> Call 112</a>
          </div>
        ) : (
          <section className="casehero fade-up">
            <div className="kicker">Your case</div>
            <h2 className="case-status">{STATUS_LABEL[c.status] ?? c.status}</h2>

            {!isClosed && stepIndex >= 0 && (
              <ol className="rail" aria-label={`Progress: step ${stepIndex + 1} of ${ACTIVE_STEPS.length}`}>
                {ACTIVE_STEPS.map((s, i) => (
                  <li key={s} className={i < stepIndex ? "done" : i === stepIndex ? "now" : "todo"}>
                    <span className="rdot">{i < stepIndex ? <Check width={10} height={10} /> : i + 1}</span>
                    <span className="rlbl">{STEP_SHORT[s]}</span>
                  </li>
                ))}
              </ol>
            )}

            {c.status === "NEW" && (
              <p className="small h-muted" style={{ margin: "10px 0 0" }}>
                <Clock width={13} height={13} style={{ verticalAlign: -2 }} /> You&apos;re in the queue. If no coordinator accepts in 2 minutes we escalate automatically — you&apos;ll see an update here.
              </p>
            )}
            {c.sla_breached && <div className="note danger small" style={{ marginTop: 10 }}>A coordinator will contact you within 5 minutes.</div>}

            <div className="case-meta">
              {c.city_name && <span><MapPin width={13} height={13} /> {c.city_name}</span>}
              <span><Globe width={13} height={13} /> {langLabel}</span>
              <span><Clock width={13} height={13} /> opened {fmtTime(c.created_at)} IST</span>
              {c.assigned_name && <span><Nurse width={13} height={13} /> {c.assigned_name}</span>}
            </div>

            {c.facility_id && c.facility_name && (
              <div className="matchedcard">
                <div className="grow">
                  <div className="tiny h-muted">Your matched clinic</div>
                  <div className="strong" style={{ fontSize: 15.5, letterSpacing: "-0.01em" }}>{c.facility_name}</div>
                </div>
                <Link href={`/provider/${c.facility_id}`} className="btn xs secondary">View</Link>
              </div>
            )}
            {c.status === "PROVIDER_CONFIRMED" && (
              <div className="note info small" style={{ marginTop: 10 }}>
                <Check width={14} height={14} style={{ verticalAlign: -2 }} /> The clinic knows you&apos;re coming. When you set off, tap <strong>I&apos;m on my way</strong>; when you walk in, tap <strong>I&apos;ve arrived</strong>.
              </div>
            )}
          </section>
        )}

        {!isClosed && !isEmergency && <CaseActions caseId={c.id} status={c.status} />}

        {/* timeline */}
        <h3 className="kicker" style={{ marginTop: 26, marginBottom: 10 }}>Timeline</h3>
        <ol className="timeline">
          {c.events.map((e) => (
            <li key={e.id}>
              <div className="ev">{EVENT_LABEL[e.type] ?? e.type}</div>
              <div className="when">{fmtDateTime(e.created_at)} IST{e.actor_type === "staff" ? " · coordinator" : ""}</div>
            </li>
          ))}
          {!isClosed && stepIndex >= 0 && stepIndex < ACTIVE_STEPS.length - 1 && (
            <li className="pending">
              <div className="ev h-muted">Next: {STATUS_LABEL[ACTIVE_STEPS[stepIndex + 1]] ?? ""}</div>
            </li>
          )}
        </ol>

        {!isClosed && c.status !== "ESCALATED_EMERGENCY" && (
          <HandoffBuilder caseId={c.id} facilityId={c.facility_id} defaultLang={c.language} />
        )}

        {canPostVisit && <PostVisitForm caseId={c.id} facilityId={c.facility_id} />}

        <div className="note small" style={{ marginTop: 26 }}>
          <Warning width={14} height={14} style={{ verticalAlign: -2 }} /> CareCompass helps you find care. We don&apos;t give medical advice or diagnose.
        </div>
        <p className="tiny h-muted center mt1">
          <Link href="/privacy" style={{ textDecoration: "underline" }}>Privacy</Link> · Your health details are deleted 90 days after this case closes.
        </p>
      </main>
    </>
  );
}
