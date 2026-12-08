import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CalendarCheck, CalendarPlus, Filter, RefreshCw } from 'lucide-react';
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
  const { token, logout } = useAuth();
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

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="page-eyebrow">
            <CalendarCheck size={13} />
            Patient Visit Tracker
          </span>
          <h1 className="page-title">My Appointments</h1>
          <p className="page-subtitle">
            Track upcoming consultations, filter by visit type or status, and cancel booked slots.
          </p>
        </div>

        <Link to="/book" className="btn btn-primary">
          <CalendarPlus size={16} />
          <span>Book Appointment</span>
        </Link>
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
          <p>You have not booked any clinic or video consultations yet.</p>
          <Link to="/book" className="btn btn-primary">
            <CalendarPlus size={16} />
            <span>Book Your First Appointment</span>
          </Link>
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
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
