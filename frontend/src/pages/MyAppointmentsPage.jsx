import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Filter,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import AppointmentCard from '../components/AppointmentCard';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { cancelAppointment, fetchMyAppointments } from '../services/api';

const STATUS_OPTIONS = [
  'All',
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

const VISIT_TYPE_OPTIONS = ['All', 'in-person', 'video'];

export default function MyAppointmentsPage() {
  const { user, role, token, logout } = useAuth();
  const navigate = useNavigate();

  // Three required main states
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Client-side filter states
  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');
  const [actionError, setActionError] = useState('');

  async function loadAppointments() {
    setLoading(true);
    setError('');
    try {
      const response = await fetchMyAppointments(token);
      const list = Array.isArray(response)
        ? response
        : response?.appointments || response?.data?.appointments || response?.data || [];
      setAppointments(Array.isArray(list) ? list : []);
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError('Unable to load your appointments. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAppointments();
  }, [token]);

  async function handleCancel(appointmentNo) {
    setActionError('');
    const target = appointments.find((item) => item.appointmentNo === appointmentNo);
    if (!target) return;

    const targetId = target._id || target.id || target.appointmentNo;
    try {
      const response = await cancelAppointment(targetId, token);
      const updated =
        response?.appointment || response?.data?.appointment || response?.data || response;

      setAppointments((prev) =>
        prev.map((item) => {
          if (item.appointmentNo !== appointmentNo) return item;
          if (updated && typeof updated === 'object' && updated.status) {
            return { ...item, ...updated };
          }
          return { ...item, status: 'cancelled' };
        })
      );
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setActionError(err?.message || 'Unable to cancel appointment. Please try again.');
    }
  }

  // Client-side combined filtering (no extra API call)
  const filteredAppointments = appointments.filter(
    (a) =>
      (statusFilter === 'All' || a.status === statusFilter) &&
      (visitTypeFilter === 'All' || a.visitType === visitTypeFilter)
  );

  // Dashboard metrics derived directly from live appointments state
  const totalCount = appointments.length;
  const activeCount = appointments.filter((a) =>
    ['booked', 'checked-in', 'in-consultation'].includes(a.status)
  ).length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const cancelledCount = appointments.filter((a) => a.status === 'cancelled').length;

  const displayName = user?.name || user?.email || 'Patient';
  const isAdmin = role === 'admin';
  const isPatient = role === 'patient';

  return (
    <section>
      <div className="dashboard-banner">
        <div className="dashboard-identity">
          <div className="dashboard-avatar" aria-hidden="true">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="dashboard-welcome-row">
              <span className="role-chip">{role || 'patient'}</span>
              <span style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                Welcome back, {displayName}
              </span>
            </div>
            <h1 className="page-title">
              {isAdmin ? 'Clinic Appointments Overview' : 'My Appointments'}
            </h1>
            <p className="page-subtitle">
              {isAdmin
                ? 'View and filter all clinic and video appointments across patients and specialists.'
                : 'Track your clinic & video consultations, filter visits, and manage bookings.'}
            </p>
          </div>
        </div>

        {isPatient && (
          <Link to="/book" className="btn btn-primary">
            <CalendarPlus size={16} />
            <span>Book Appointment</span>
          </Link>
        )}
      </div>

      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-content">
            <span className="kpi-label">Total Appointments</span>
            <span className="kpi-value">{loading ? '—' : totalCount}</span>
            <span className="kpi-sub">All recorded visits</span>
          </div>
          <div className="kpi-icon">
            <CalendarCheck size={21} />
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-content">
            <span className="kpi-label">Upcoming / Active</span>
            <span className="kpi-value">{loading ? '—' : activeCount}</span>
            <span className="kpi-sub">Booked or in progress</span>
          </div>
          <div className="kpi-icon blue">
            <CalendarClock size={21} />
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-content">
            <span className="kpi-label">Completed Visits</span>
            <span className="kpi-value">{loading ? '—' : completedCount}</span>
            <span className="kpi-sub">Finished consultations</span>
          </div>
          <div className="kpi-icon mint">
            <CheckCircle2 size={21} />
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-content">
            <span className="kpi-label">Cancelled</span>
            <span className="kpi-value">{loading ? '—' : cancelledCount}</span>
            <span className="kpi-sub">Released time slots</span>
          </div>
          <div className="kpi-icon slate">
            <XCircle size={21} />
          </div>
        </div>
      </div>

      <div className="card filter-bar">
        <div className="filter-controls">
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontWeight: 700,
              fontSize: '0.88rem',
              color: 'var(--color-primary)',
            }}
          >
            <Filter size={15} />
            Filters:
          </span>

          <div className="filter-item">
            <label htmlFor="status-filter">Status</label>
            <select
              id="status-filter"
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-item">
            <label htmlFor="visit-type-filter">Visit Type</label>
            <select
              id="visit-type-filter"
              className="form-select"
              value={visitTypeFilter}
              onChange={(e) => setVisitTypeFilter(e.target.value)}
            >
              {VISIT_TYPE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
            Showing {filteredAppointments.length} of {appointments.length}
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadAppointments}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{actionError}</span>
        </div>
      )}

      {loading ? (
        <div className="card">
          <Loading message="Loading your appointments…" />
        </div>
      ) : error ? (
        <div className="card card-padded">
          <div className="alert alert-error" role="alert" style={{ marginBottom: '0.75rem' }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{error}</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadAppointments}>
            Try Again
          </button>
        </div>
      ) : appointments.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon">
            <CalendarCheck size={26} />
          </div>
          <h3>No Appointments Yet</h3>
          <p>
            {isAdmin
              ? 'No appointments have been booked in the clinic yet.'
              : 'You have not booked any clinic or video consultations yet.'}
          </p>
          {isPatient && (
            <Link to="/book" className="btn btn-primary">
              <CalendarPlus size={16} />
              <span>Book Your First Appointment</span>
            </Link>
          )}
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon">
            <Filter size={24} />
          </div>
          <h3>No Matching Appointments</h3>
          <p>No appointments match the selected status and visit type filters.</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setStatusFilter('All');
              setVisitTypeFilter('All');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="appointments-grid">
          {filteredAppointments.map((appt) => (
            <AppointmentCard
              key={appt._id || appt.id || appt.appointmentNo}
              appointmentNo={appt.appointmentNo}
              doctorName={appt.doctorName || appt.doctor?.name || 'Doctor'}
              patientName={isAdmin ? appt.patientName || appt.patientId?.name : undefined}
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={isPatient ? handleCancel : undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}
