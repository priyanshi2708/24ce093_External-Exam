import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Eye,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import {
  cancelAppointment,
  fetchAdminAppointments,
  updateAppointmentStatus,
} from '../services/api';

const STATUS_FILTERS = [
  'All',
  'upcoming',
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const STATUS_BADGE_MAP = {
  booked: { backgroundColor: '#EFF6FF', color: '#1D4ED8', borderColor: '#BFDBFE' },
  'checked-in': { backgroundColor: '#F0FDFA', color: '#0F766E', borderColor: '#99F6E4' },
  'in-consultation': { backgroundColor: '#FFF7ED', color: '#C2410C', borderColor: '#FED7AA' },
  completed: { backgroundColor: '#ECFDF5', color: '#15803D', borderColor: '#BBF7D0' },
  cancelled: { backgroundColor: '#F3F4F6', color: '#4B5563', borderColor: '#D1D5DB' },
};

function formatDateDDMMYYYY(rawDate) {
  if (!rawDate) return '—';
  const match = String(rawDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return String(rawDate);
}

export default function AdminAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [appointments, setAppointments] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 8, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters synced with query params for clickable dashboard links
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState(searchParams.get('status') || 'All');
  const [visitType, setVisitType] = useState(searchParams.get('visitType') || 'All');
  const [dateFilter, setDateFilter] = useState(searchParams.get('date') || '');
  const [page, setPage] = useState(1);

  const [selectedAppt, setSelectedAppt] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  async function loadAppointments(targetPage = page) {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminAppointments(
        {
          search: search.trim(),
          status,
          visitType,
          date: dateFilter,
          page: targetPage,
          limit: 8,
        },
        token
      );
      setAppointments(Array.isArray(res?.appointments) ? res.appointments : []);
      if (res?.pagination) {
        setPagination(res.pagination);
      }
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err?.message || 'Unable to load clinic appointments.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAppointments(page);
  }, [status, visitType, dateFilter, page, token]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setPage(1);
    loadAppointments(1);
  }

  function handleResetFilters() {
    setSearch('');
    setStatus('All');
    setVisitType('All');
    setDateFilter('');
    setPage(1);
    setSearchParams({});
  }

  async function handleAdvanceStatus(appt) {
    const nextStatus = NEXT_STATUS[appt.status];
    if (!nextStatus) return;

    setFeedback({ type: '', text: '' });
    setActionBusy(true);
    try {
      const res = await updateAppointmentStatus(appt._id, nextStatus, token);
      const updated = res?.appointment;
      if (updated) {
        setAppointments((prev) => prev.map((a) => (a._id === appt._id ? { ...a, ...updated } : a)));
        if (selectedAppt?._id === appt._id) {
          setSelectedAppt({ ...selectedAppt, ...updated });
        }
      }
      setFeedback({
        type: 'success',
        text: `Appointment ${appt.appointmentNo} updated to "${nextStatus}".`,
      });
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setFeedback({ type: 'error', text: err?.message || 'Failed to update appointment status.' });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setFeedback({ type: '', text: '' });
    setActionBusy(true);
    try {
      const res = await cancelAppointment(cancelTarget._id, token);
      const updated = res?.appointment;
      if (updated) {
        setAppointments((prev) =>
          prev.map((a) => (a._id === cancelTarget._id ? { ...a, ...updated } : a))
        );
        if (selectedAppt?._id === cancelTarget._id) {
          setSelectedAppt({ ...selectedAppt, ...updated });
        }
      }
      setFeedback({
        type: 'success',
        text: `Appointment ${cancelTarget.appointmentNo} has been cancelled and its slot released.`,
      });
      setCancelTarget(null);
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setFeedback({ type: 'error', text: err?.message || 'Failed to cancel appointment.' });
      setCancelTarget(null);
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="page-eyebrow">
            <CalendarCheck size={13} />
            Admin Appointment Operations
          </span>
          <h1 className="page-title">Appointment Management</h1>
          <p className="page-subtitle">
            Search by patient or doctor, filter by date/status/visit type, advance visit status, or
            cancel booked slots.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => loadAppointments(page)}
          disabled={loading}
        >
          <RefreshCw size={15} />
          <span>Refresh</span>
        </button>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`} role="status">
          {feedback.type === 'success' ? (
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          ) : (
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form className="card toolbar-card" onSubmit={handleSearchSubmit}>
        <div className="toolbar-filters">
          <div className="search-box">
            <Search size={15} className="input-icon" />
            <input
              type="text"
              className="form-input"
              placeholder="Search patient, doctor, or ref no…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-sm">
            Search
          </button>

          <select
            aria-label="Filter by status"
            className="form-select"
            style={{ width: '155px', padding: '0.5rem 0.7rem' }}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt} value={opt}>
                Status: {opt}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by visit type"
            className="form-select"
            style={{ width: '145px', padding: '0.5rem 0.7rem' }}
            value={visitType}
            onChange={(e) => {
              setVisitType(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">Visit: All</option>
            <option value="in-person">in-person</option>
            <option value="video">video</option>
          </select>

          <input
            aria-label="Filter by date"
            type="date"
            className="form-input"
            style={{ width: '155px', padding: '0.46rem 0.65rem' }}
            value={dateFilter === 'today' ? new Date().toISOString().slice(0, 10) : dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
          />

          <button type="button" className="btn btn-outline btn-sm" onClick={handleResetFilters}>
            Reset
          </button>
        </div>

        <span style={{ fontSize: '0.83rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
          Total: {pagination.total}
        </span>
      </form>

      {loading ? (
        <div className="card">
          <Loading message="Loading clinic appointments…" />
        </div>
      ) : error ? (
        <div className="card card-padded">
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => loadAppointments(page)}>
            Try Again
          </button>
        </div>
      ) : appointments.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon">
            <CalendarCheck size={24} />
          </div>
          <h3>No Appointments Found</h3>
          <p>Try adjusting your search or filter criteria.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ref No.</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Date &amp; Slot</th>
                  <th>Visit / Fee</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => {
                  const badge = STATUS_BADGE_MAP[appt.status] || STATUS_BADGE_MAP.booked;
                  const nextStatus = NEXT_STATUS[appt.status];
                  return (
                    <tr key={appt._id}>
                      <td>
                        <strong>{appt.appointmentNo}</strong>
                        {appt.hasConflict && (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              color: '#b91c1c',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              marginTop: '0.2rem',
                            }}
                          >
                            <AlertTriangle size={12} /> Conflict
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{appt.patientName || 'Patient'}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                          {appt.patientPhone || appt.patientEmail || ''}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{appt.doctorName}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                          {appt.doctorSpecialization || ''}
                        </div>
                      </td>
                      <td>
                        <div>{formatDateDDMMYYYY(appt.date)}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                          {appt.timeSlot}
                        </div>
                      </td>
                      <td>
                        <div style={{ textTransform: 'capitalize' }}>{appt.visitType}</div>
                        <div style={{ fontWeight: 700, color: 'var(--color-primary)' }}>₹{appt.fee}</div>
                      </td>
                      <td>
                        <span className="status-badge" style={badge}>
                          {appt.status}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setSelectedAppt(appt)}
                          >
                            <Eye size={14} />
                            <span>Details</span>
                          </button>

                          {nextStatus && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={actionBusy}
                              onClick={() => handleAdvanceStatus(appt)}
                            >
                              <span>{nextStatus}</span>
                              <ArrowRight size={13} />
                            </button>
                          )}

                          {appt.status === 'booked' && (
                            <button
                              type="button"
                              className="btn btn-danger-soft btn-sm"
                              disabled={actionBusy}
                              onClick={() => setCancelTarget(appt)}
                            >
                              <XCircle size={14} />
                              <span>Cancel</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar">
            <span style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)' }}>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedAppt && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="appt-detail-title">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 id="appt-detail-title">Appointment Details — {selectedAppt.appointmentNo}</h2>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSelectedAppt(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="appt-details">
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Patient Name</span>
                  <span className="appt-detail-value">{selectedAppt.patientName || '—'}</span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Patient Contact</span>
                  <span className="appt-detail-value" style={{ textTransform: 'none' }}>
                    {selectedAppt.patientPhone || selectedAppt.patientEmail || '—'}
                  </span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Assigned Doctor</span>
                  <span className="appt-detail-value">{selectedAppt.doctorName}</span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Specialization</span>
                  <span className="appt-detail-value">{selectedAppt.doctorSpecialization || '—'}</span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Date &amp; Slot</span>
                  <span className="appt-detail-value">
                    {formatDateDDMMYYYY(selectedAppt.date)} at {selectedAppt.timeSlot}
                  </span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Visit &amp; Fee</span>
                  <span className="appt-detail-value">
                    {selectedAppt.visitType} &bull; ₹{selectedAppt.fee}
                  </span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Current Status</span>
                  <span className="appt-detail-value">{selectedAppt.status}</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedAppt(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Appointment"
        message={
          cancelTarget
            ? `Cancel appointment ${cancelTarget.appointmentNo} for ${cancelTarget.patientName || 'this patient'}? This will release the ${cancelTarget.timeSlot} slot.`
            : ''
        }
        confirmLabel="Confirm Cancellation"
        confirmVariant="btn-danger-soft"
        busy={actionBusy}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </section>
  );
}
