import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import {
  fetchAdminPatientDetail,
  fetchAdminPatients,
  updateAdminPatient,
} from '../services/api';

function formatDateDDMMYYYY(rawDate) {
  if (!rawDate) return '—';
  const match = String(rawDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return String(rawDate);
}

export default function AdminPatientsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [search, setSearch] = useState('');

  // History modal
  const [detailModal, setDetailModal] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Edit modal
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '' });
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);

  // Toggle status confirmation
  const [toggleTarget, setToggleTarget] = useState(null);

  async function loadPatients() {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminPatients({ search: search.trim() }, token);
      setPatients(Array.isArray(res?.patients) ? res.patients : []);
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err?.message || 'Unable to load registered patients.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPatients();
  }, [token]);

  async function openHistory(patient) {
    setLoadingDetail(true);
    setDetailModal({ patient, appointments: [] });
    try {
      const res = await fetchAdminPatientDetail(patient._id, token);
      setDetailModal({
        patient: res?.patient || patient,
        appointments: Array.isArray(res?.appointments) ? res.appointments : [],
      });
    } catch {
      setDetailModal({ patient, appointments: [] });
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editTarget || saving) return;
    if (!editForm.name.trim()) {
      setEditError('Name is required.');
      return;
    }
    if (!/^\d{10}$/.test(editForm.phone.trim())) {
      setEditError('Phone must be a 10-digit number.');
      return;
    }

    setSaving(true);
    setEditError('');
    try {
      const res = await updateAdminPatient(
        editTarget._id,
        { name: editForm.name.trim(), phone: editForm.phone.trim() },
        token
      );
      setPatients((prev) =>
        prev.map((p) => (p._id === editTarget._id ? { ...p, ...res.patient } : p))
      );
      setFeedback({ type: 'success', text: `Updated profile for ${res.patient.name}.` });
      setEditTarget(null);
    } catch (err) {
      setEditError(err?.message || 'Failed to update patient.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmToggleActive() {
    if (!toggleTarget) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const nextActive = toggleTarget.isActive === false;
      const res = await updateAdminPatient(toggleTarget._id, { isActive: nextActive }, token);
      setPatients((prev) =>
        prev.map((p) => (p._id === toggleTarget._id ? { ...p, ...res.patient } : p))
      );
      setFeedback({
        type: 'success',
        text: `${toggleTarget.name} account ${nextActive ? 'activated' : 'deactivated'}.`,
      });
      setToggleTarget(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to update account status.' });
      setToggleTarget(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="page-eyebrow">
            <Users size={13} />
            Admin Patient Directory
          </span>
          <h1 className="page-title">Patient Management</h1>
          <p className="page-subtitle">
            View registered patients, inspect appointment history, update contact info, and manage
            account status.
          </p>
        </div>

        <button type="button" className="btn btn-outline" onClick={loadPatients} disabled={loading}>
          <RefreshCw size={15} />
          <span>Refresh</span>
        </button>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`} role="status">
          {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      <form
        className="card toolbar-card"
        onSubmit={(e) => {
          e.preventDefault();
          loadPatients();
        }}
      >
        <div className="toolbar-filters">
          <div className="search-box">
            <Search size={15} className="input-icon" />
            <input
              type="text"
              className="form-input"
              placeholder="Search patient name, email, or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">
            Search
          </button>
        </div>
        <span style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
          {patients.length} registered patient(s)
        </span>
      </form>

      {loading ? (
        <div className="card">
          <Loading message="Loading patient records…" />
        </div>
      ) : error ? (
        <div className="card card-padded">
          <div className="alert alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadPatients}>
            Retry
          </button>
        </div>
      ) : patients.length === 0 ? (
        <div className="card empty-state">
          <h3>No Patients Found</h3>
          <p>No registered patient accounts match your search.</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Phone</th>
                  <th>Account Status</th>
                  <th>Upcoming</th>
                  <th>Completed</th>
                  <th>Cancelled</th>
                  <th>Total</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{p.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                        {p.email}
                      </div>
                    </td>
                    <td>{p.phone}</td>
                    <td>
                      <span className={`availability-pill ${p.isActive ? 'available' : 'unavailable'}`}>
                        {p.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td>{p.upcomingAppointments}</td>
                    <td>{p.completedAppointments}</td>
                    <td>{p.cancelledAppointments}</td>
                    <td>
                      <strong>{p.totalAppointments}</strong>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openHistory(p)}
                        >
                          <Eye size={14} />
                          <span>History</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditTarget(p);
                            setEditForm({ name: p.name, phone: p.phone });
                            setEditError('');
                          }}
                        >
                          <Edit3 size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${p.isActive ? 'btn-danger-soft' : 'btn-outline'}`}
                          onClick={() => setToggleTarget(p)}
                        >
                          {p.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detailModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel modal-lg">
            <div className="modal-header">
              <h2>Patient Profile &amp; History — {detailModal.patient.name}</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setDetailModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="appt-details" style={{ marginBottom: '1rem' }}>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Name</span>
                  <span className="appt-detail-value">{detailModal.patient.name}</span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Email</span>
                  <span className="appt-detail-value" style={{ textTransform: 'none' }}>
                    {detailModal.patient.email}
                  </span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Phone</span>
                  <span className="appt-detail-value">{detailModal.patient.phone}</span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Account Status</span>
                  <span className="appt-detail-value">
                    {detailModal.patient.isActive !== false ? 'Active' : 'Deactivated'}
                  </span>
                </div>
              </div>

              <h3 style={{ margin: '0 0 0.6rem', fontSize: '1rem' }}>Appointment History</h3>
              {loadingDetail ? (
                <Loading message="Loading patient history…" />
              ) : detailModal.appointments.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                  No appointment history found for this patient.
                </p>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Ref No.</th>
                        <th>Doctor</th>
                        <th>Date</th>
                        <th>Slot</th>
                        <th>Type / Fee</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailModal.appointments.map((a) => (
                        <tr key={a._id}>
                          <td>{a.appointmentNo}</td>
                          <td>{a.doctorName}</td>
                          <td>{formatDateDDMMYYYY(a.date)}</td>
                          <td>{a.timeSlot}</td>
                          <td>
                            {a.visitType} (₹{a.fee})
                          </td>
                          <td style={{ textTransform: 'capitalize' }}>{a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setDetailModal(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {editTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h2>Edit Patient — {editTarget.name}</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} noValidate>
              <div className="modal-body">
                {editError && (
                  <div className="alert alert-error">
                    <AlertCircle size={18} />
                    <span>{editError}</span>
                  </div>
                )}
                <div className="form-group">
                  <label htmlFor="patient-edit-name" className="form-label">
                    Full Name
                  </label>
                  <input
                    id="patient-edit-name"
                    type="text"
                    className="form-input"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="patient-edit-phone" className="form-label">
                    Phone Number (10 digits)
                  </label>
                  <input
                    id="patient-edit-phone"
                    type="text"
                    className="form-input"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Patient Account' : 'Activate Patient Account'}
        message={
          toggleTarget
            ? toggleTarget.isActive
              ? `Deactivate ${toggleTarget.name}? They will not be able to log in until reactivated.`
              : `Reactivate ${toggleTarget.name}'s account?`
            : ''
        }
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        confirmVariant={toggleTarget?.isActive ? 'btn-danger-soft' : 'btn-primary'}
        busy={saving}
        onConfirm={handleConfirmToggleActive}
        onCancel={() => setToggleTarget(null)}
      />
    </section>
  );
}
