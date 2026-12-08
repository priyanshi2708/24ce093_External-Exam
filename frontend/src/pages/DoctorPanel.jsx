import {
  Activity,
  CalendarClock,
  ClipboardCheck,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const WORKFLOW_STAGES = [
  { label: 'booked', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  { label: 'checked-in', bg: '#F0FDFA', color: '#0F766E', border: '#99F6E4' },
  { label: 'in-consultation', bg: '#FFF7ED', color: '#C2410C', border: '#FED7AA' },
  { label: 'completed', bg: '#ECFDF5', color: '#15803D', border: '#BBF7D0' },
];

export default function DoctorPanel() {
  const { user } = useAuth();

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="page-eyebrow">
            <Stethoscope size={13} />
            Lazy-Loaded Clinical Workspace
          </span>
          <h1 className="page-title">Doctor Panel</h1>
          <p className="page-subtitle">
            Welcome, {user?.name || user?.email || 'Doctor'}. Manage daily patient visits and
            consultation status transitions.
          </p>
        </div>

        <span
          className="status-badge"
          style={{
            backgroundColor: 'var(--color-lavender)',
            color: 'var(--color-primary)',
            borderColor: '#d5c7eb',
            padding: '0.45rem 0.9rem',
          }}
        >
          <ShieldCheck size={14} style={{ marginRight: '0.35rem' }} />
          Role Verified: Doctor
        </span>
      </div>

      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-icon">
            <CalendarClock size={22} />
          </div>
          <div>
            <div className="kpi-label">Session Hours</div>
            <div className="kpi-value">09:00 – 12:30</div>
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-icon mint">
            <Users size={22} />
          </div>
          <div>
            <div className="kpi-label">Slot Duration</div>
            <div className="kpi-value">30 mins</div>
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-icon">
            <Activity size={22} />
          </div>
          <div>
            <div className="kpi-label">Visit Modes</div>
            <div className="kpi-value">In-Person / Video</div>
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-icon mint">
            <ClipboardCheck size={22} />
          </div>
          <div>
            <div className="kpi-label">Bundle Mode</div>
            <div className="kpi-value">Code-Split</div>
          </div>
        </div>
      </div>

      <div className="doctor-sections">
        <div className="card card-padded">
          <h2 style={{ margin: '0 0 0.45rem', fontSize: '1.15rem', fontWeight: 700 }}>
            Appointment Status Updates (Placeholder)
          </h2>
          <p style={{ margin: '0 0 1rem', color: 'var(--color-text-secondary)', fontSize: '0.92rem' }}>
            This section is reserved for transitioning patient visits through the clinic consultation
            pipeline once doctor queue endpoints are connected.
          </p>

          <div className="status-flow" aria-label="Appointment consultation stages">
            {WORKFLOW_STAGES.map((stage, idx) => (
              <div key={stage.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                <span
                  className="status-badge"
                  style={{
                    backgroundColor: stage.bg,
                    color: stage.color,
                    borderColor: stage.border,
                  }}
                >
                  {stage.label}
                </span>
                {idx < WORKFLOW_STAGES.length - 1 && (
                  <span style={{ color: 'var(--color-text-secondary)', fontWeight: 700 }}>&rarr;</span>
                )}
              </div>
            ))}
          </div>

          <div className="alert alert-info" style={{ marginTop: '1rem', marginBottom: 0 }}>
            <ClipboardCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>
              Doctor queue fetching and status update actions are intentionally left as a clean
              placeholder to avoid unsupported backend requests.
            </span>
          </div>
        </div>

        <div className="card card-padded">
          <h2 style={{ margin: '0 0 0.45rem', fontSize: '1.15rem', fontWeight: 700 }}>
            Doctor Profile &amp; Clinic Rules
          </h2>
          <p style={{ margin: '0 0 1rem', color: 'var(--color-text-secondary)', fontSize: '0.92rem' }}>
            Operational guidelines for the active MediSlot clinical session.
          </p>

          <ul
            style={{
              margin: 0,
              paddingLeft: '1.15rem',
              display: 'grid',
              gap: '0.65rem',
              color: 'var(--color-text)',
              fontSize: '0.9rem',
            }}
          >
            <li>Only users authenticated with the <strong>doctor</strong> role can view this route.</li>
            <li>DoctorPanel is dynamically imported via <code>React.lazy()</code> and <code>Suspense</code>.</li>
            <li>Morning clinic slots run every 30 minutes from 09:00 to 12:30.</li>
            <li>Video consultations automatically apply an 80% fee policy calculated server-side.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
