import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserX,
  Users,
  XCircle,
} from 'lucide-react';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { fetchAdminOverview } from '../services/api';

export default function AdminDashboardPage() {
  const { user, role, token, logout } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadOverview() {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminOverview(token);
      setOverview(res?.overview || null);
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err?.message || 'Unable to load clinic overview statistics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, [token]);

  const displayName = user?.name || user?.email || 'Clinic Admin';

  const statCards = overview
    ? [
        {
          label: 'Total Appointments',
          value: overview.totalAppointments,
          sub: 'All clinic bookings',
          icon: CalendarCheck,
          tone: '',
          to: '/admin/appointments',
        },
        {
          label: "Today's Appointments",
          value: overview.todayAppointments,
          sub: 'Scheduled for today (UTC)',
          icon: CalendarDays,
          tone: 'blue',
          to: '/admin/appointments?date=today',
        },
        {
          label: 'Upcoming Appointments',
          value: overview.upcomingAppointments,
          sub: 'Active booked & in-progress',
          icon: CalendarClock,
          tone: 'blue',
          to: '/admin/appointments?status=upcoming',
        },
        {
          label: 'Completed Appointments',
          value: overview.completedAppointments,
          sub: 'Finished consultations',
          icon: CheckCircle2,
          tone: 'mint',
          to: '/admin/appointments?status=completed',
        },
        {
          label: 'Cancelled Appointments',
          value: overview.cancelledAppointments,
          sub: 'Freed time slots',
          icon: XCircle,
          tone: 'slate',
          to: '/admin/appointments?status=cancelled',
        },
        {
          label: 'Registered Patients',
          value: overview.totalPatients,
          sub: 'Manage patient accounts',
          icon: Users,
          tone: '',
          to: '/admin/patients',
        },
        {
          label: 'Registered Doctors',
          value: overview.totalDoctors,
          sub: 'View & edit clinic roster',
          icon: Stethoscope,
          tone: '',
          to: '/admin/doctors',
        },
        {
          label: 'Available Doctors',
          value: overview.availableDoctors,
          sub: 'Open for patient booking',
          icon: UserCheck,
          tone: 'mint',
          to: '/admin/doctors?availability=available',
        },
        {
          label: 'Unavailable Doctors',
          value: overview.unavailableDoctors,
          sub: 'Paused or inactive schedules',
          icon: UserX,
          tone: 'slate',
          to: '/admin/doctors?availability=unavailable',
        },
      ]
    : [];

  return (
    <section>
      <div className="dashboard-banner">
        <div className="dashboard-identity">
          <div className="dashboard-avatar" aria-hidden="true">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="dashboard-welcome-row">
              <span className="role-chip">
                <ShieldCheck size={12} />
                {role || 'admin'}
              </span>
              <span style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                Welcome back, {displayName}
              </span>
            </div>
            <h1 className="page-title">Clinic Administration Dashboard</h1>
            <p className="page-subtitle">
              Real-time overview across appointments, doctors, patients, and clinic schedules. Click any
              card to manage records.
            </p>
          </div>
        </div>

        <button type="button" className="btn btn-outline" onClick={loadOverview} disabled={loading}>
          <RefreshCw size={15} />
          <span>Refresh Stats</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <span>{error}</span>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadOverview}>
            Retry
          </button>
        </div>
      )}

      {overview?.conflictCount > 0 && (
        <div className="alert alert-error" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <strong>Schedule Conflict Detected:</strong> {overview.conflictCount} overlapping
            doctor/date/slot booking group(s) found.
          </div>
          <button
            type="button"
            className="btn btn-danger-soft btn-sm"
            onClick={() => navigate('/admin/appointments')}
          >
            Inspect Appointments
          </button>
        </div>
      )}

      {loading ? (
        <div className="card">
          <Loading message="Loading real-time clinic overview…" />
        </div>
      ) : (
        <>
          <div className="kpi-grid-5">
            {statCards.slice(0, 5).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  className="card kpi-card clickable"
                  onClick={() => navigate(item.to)}
                >
                  <div className="kpi-content">
                    <span className="kpi-label">{item.label}</span>
                    <span className="kpi-value">{item.value}</span>
                    <span className="kpi-sub">{item.sub}</span>
                  </div>
                  <div className={`kpi-icon ${item.tone}`}>
                    <Icon size={20} />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="kpi-grid">
            {statCards.slice(5).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  className="card kpi-card clickable"
                  onClick={() => navigate(item.to)}
                >
                  <div className="kpi-content">
                    <span className="kpi-label">{item.label}</span>
                    <span className="kpi-value">{item.value}</span>
                    <span className="kpi-sub">{item.sub}</span>
                  </div>
                  <div className={`kpi-icon ${item.tone}`}>
                    <Icon size={20} />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="card card-padded">
            <h2 style={{ margin: '0 0 0.45rem', fontSize: '1.1rem', fontWeight: 700 }}>
              Quick Clinic Operations
            </h2>
            <p style={{ margin: '0 0 1rem', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
              Jump directly to any management module. All updates persist to MongoDB and synchronize
              immediately across Patient and Doctor views.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => navigate('/admin/appointments')}
              >
                Manage Appointments
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/admin/doctors')}
              >
                Add / Edit Doctors
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/admin/patients')}
              >
                Manage Patients
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => navigate('/admin/schedules')}
              >
                Configure Doctor Schedules
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
