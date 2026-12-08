import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Stethoscope,
  X,
} from 'lucide-react';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import {
  createAdminDoctor,
  fetchAdminDoctorSchedule,
  fetchAdminDoctors,
  updateAdminDoctor,
} from '../services/api';

const EMPTY_FORM = {
  name: '',
  specialization: '',
  consultationFee: '500',
  phone: '',
  email: '',
  password: '',
  isAvailable: true,
  isActive: true,
};

function formatDateDDMMYYYY(rawDate) {
  if (!rawDate) return '—';
  const match = String(rawDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return String(rawDate);
}

export default function AdminDoctorsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [search, setSearch] = useState('');
  const [specialization, setSpecialization] = useState('All');
  const [availability, setAvailability] = useState(searchParams.get('availability') || 'All');

  // Add/Edit Modal
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit' | null
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Schedule/Profile Modal
  const [profileView, setProfileView] = useState(null);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  async function loadDoctors() {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminDoctors({ search, specialization, availability }, token);
      setDoctors(Array.isArray(res?.doctors) ? res.doctors : []);
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err?.message || 'Unable to load doctors.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDoctors();
  }, [specialization, availability, token]);

  const specializations = ['All', ...Array.from(new Set(doctors.map((d) => d.specialization).filter(Boolean)))];

  function openAddModal() {
    setModalMode('add');
    setEditingDoctor(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
  }

  function openEditModal(doc) {
    setModalMode('edit');
    setEditingDoctor(doc);
    setForm({
      name: doc.name || '',
      specialization: doc.specialization || '',
      consultationFee: String(doc.consultationFee ?? 500),
      phone: doc.phone || '',
      email: doc.email || '',
      password: '',
      isAvailable: doc.isAvailable !== false,
      isActive: doc.isActive !== false,
    });
    setFormErrors({});
  }

  function validateForm() {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Doctor name is required.';
    if (!form.specialization.trim()) errs.specialization = 'Specialization is required.';
    const fee = Number(form.consultationFee);
    if (Number.isNaN(fee) || fee < 100 || fee > 5000) {
      errs.consultationFee = 'Fee must be between ₹100 and ₹5000.';
    }
    if (form.phone.trim() && !/^\d{10}$/.test(form.phone.trim())) {
      errs.phone = 'Phone must be 10 digits.';
    }
    if (modalMode === 'add' && form.password) {
      if (!form.email.trim()) errs.email = 'Email is required when setting a login password.';
      if (!/^\d{10}$/.test(form.phone.trim())) errs.phone = '10-digit phone is required for login account.';
      if (form.password.length < 6) errs.password = 'Password must be at least 6 characters.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSaveDoctor(e) {
    e.preventDefault();
    if (saving || !validateForm()) return;

    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = {
        name: form.name.trim(),
        specialization: form.specialization.trim(),
        consultationFee: Number(form.consultationFee),
        phone: form.phone.trim(),
        email: form.email.trim(),
        isAvailable: form.isAvailable,
        isActive: form.isActive,
      };

      if (modalMode === 'add') {
        if (form.password) payload.password = form.password;
        const res = await createAdminDoctor(payload, token);
        setFeedback({ type: 'success', text: `Added ${res.doctor.name} to clinic directory.` });
      } else if (editingDoctor) {
        const res = await updateAdminDoctor(editingDoctor._id, payload, token);
        setFeedback({ type: 'success', text: `Updated ${res.doctor.name} successfully.` });
      }

      setModalMode(null);
      await loadDoctors();
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setFormErrors({ submit: err?.message || 'Unable to save doctor record.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickToggle(doc, field) {
    setFeedback({ type: '', text: '' });
    try {
      const nextVal = field === 'isAvailable' ? !doc.isAvailable : doc.isActive === false;
      const res = await updateAdminDoctor(doc._id, { [field]: nextVal }, token);
      setDoctors((prev) => prev.map((d) => (d._id === doc._id ? { ...d, ...res.doctor } : d)));
      setFeedback({
        type: 'success',
        text: `${doc.name} ${field === 'isAvailable' ? (nextVal ? 'marked Available' : 'marked Unavailable') : nextVal ? 'activated' : 'deactivated'}.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Update failed.' });
    }
  }

  async function openDoctorProfileModal(doc) {
    setLoadingSchedule(true);
    setProfileView({ doctor: doc, appointments: [] });
    try {
      const res = await fetchAdminDoctorSchedule(doc._id, token);
      setProfileView({
        doctor: res?.doctor || doc,
        appointments: Array.isArray(res?.appointments) ? res.appointments : [],
      });
    } catch {
      setProfileView({ doctor: doc, appointments: [] });
    } finally {
      setLoadingSchedule(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="page-eyebrow">
            <Stethoscope size={13} />
            Admin Doctor Directory
          </span>
          <h1 className="page-title">Doctor Management</h1>
          <p className="page-subtitle">
            Add doctors, edit consultation fees &amp; specializations, toggle availability, and inspect
            assigned schedules.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button type="button" className="btn btn-outline" onClick={loadDoctors} disabled={loading}>
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={openAddModal}>
            <Plus size={16} />
            <span>Add Doctor</span>
          </button>
        </div>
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
          loadDoctors();
        }}
      >
        <div className="toolbar-filters">
          <div className="search-box">
            <Search size={15} className="input-icon" />
            <input
              type="text"
              className="form-input"
              placeholder="Search doctor name or specialization…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-sm">
            Search
          </button>

          <select
            aria-label="Filter by specialization"
            className="form-select"
            style={{ width: '185px', padding: '0.5rem 0.7rem' }}
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
          >
            {specializations.map((sp) => (
              <option key={sp} value={sp}>
                {sp === 'All' ? 'Specialization: All' : sp}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by availability"
            className="form-select"
            style={{ width: '175px', padding: '0.5rem 0.7rem' }}
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
          >
            <option value="All">Availability: All</option>
            <option value="available">Available Only</option>
            <option value="unavailable">Unavailable / Inactive</option>
          </select>
        </div>

        <span style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
          {doctors.length} doctor(s)
        </span>
      </form>

      {loading ? (
        <div className="card">
          <Loading message="Loading doctors…" />
        </div>
      ) : error ? (
        <div className="card card-padded">
          <div className="alert alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadDoctors}>
            Retry
          </button>
        </div>
      ) : doctors.length === 0 ? (
        <div className="card empty-state">
          <h3>No Doctors Match Filters</h3>
          <p>Add a new specialist or reset the filter controls.</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Specialization</th>
                  <th>Fee</th>
                  <th>Availability</th>
                  <th>Account</th>
                  <th>Appointments</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => {
                  const isAvail = doc.isAvailable !== false;
                  const isActive = doc.isActive !== false;
                  return (
                    <tr key={doc._id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{doc.name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                          {doc.email || doc.phone || 'Directory Profile'}
                        </div>
                      </td>
                      <td>{doc.specialization}</td>
                      <td>
                        <strong>₹{doc.consultationFee}</strong>
                      </td>
                      <td>
                        <span className={`availability-pill ${isAvail ? 'available' : 'unavailable'}`}>
                          {isAvail ? 'Available' : 'Unavailable'}
                        </span>
                      </td>
                      <td>
                        <span className={`availability-pill ${isActive ? 'available' : 'unavailable'}`}>
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <span>{doc.upcomingAppointments ?? 0} upcoming</span>
                        <span style={{ color: 'var(--color-text-secondary)' }}>
                          {' '}
                          / {doc.totalAppointments ?? 0} total
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openEditModal(doc)}
                          >
                            <Edit3 size={14} />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleQuickToggle(doc, 'isAvailable')}
                          >
                            {isAvail ? 'Pause' : 'Enable'}
                          </button>

                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleQuickToggle(doc, 'isActive')}
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>

                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openDoctorProfileModal(doc)}
                          >
                            <CalendarClock size={14} />
                            <span>Schedule</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalMode && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="doc-modal-title">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 id="doc-modal-title">
                {modalMode === 'add' ? 'Add New Doctor' : `Edit Doctor — ${editingDoctor?.name}`}
              </h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setModalMode(null)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveDoctor} noValidate>
              <div className="modal-body">
                {formErrors.submit && (
                  <div className="alert alert-error" role="alert">
                    <AlertCircle size={18} />
                    <span>{formErrors.submit}</span>
                  </div>
                )}

                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="doc-name" className="form-label">
                      Doctor Name *
                    </label>
                    <input
                      id="doc-name"
                      type="text"
                      className={`form-input ${formErrors.name ? 'has-error' : ''}`}
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Dr. Meera Desai"
                    />
                    {formErrors.name && <span className="field-error">{formErrors.name}</span>}
                  </div>

                  <div className="form-group">
                    <label htmlFor="doc-spec" className="form-label">
                      Specialization *
                    </label>
                    <input
                      id="doc-spec"
                      type="text"
                      className={`form-input ${formErrors.specialization ? 'has-error' : ''}`}
                      value={form.specialization}
                      onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                      placeholder="Neurology"
                    />
                    {formErrors.specialization && (
                      <span className="field-error">{formErrors.specialization}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="doc-fee" className="form-label">
                      Consultation Fee (₹100–5000) *
                    </label>
                    <input
                      id="doc-fee"
                      type="number"
                      min={100}
                      max={5000}
                      className={`form-input ${formErrors.consultationFee ? 'has-error' : ''}`}
                      value={form.consultationFee}
                      onChange={(e) => setForm({ ...form, consultationFee: e.target.value })}
                    />
                    {formErrors.consultationFee && (
                      <span className="field-error">{formErrors.consultationFee}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="doc-phone" className="form-label">
                      Phone (10 digits)
                    </label>
                    <input
                      id="doc-phone"
                      type="text"
                      className={`form-input ${formErrors.phone ? 'has-error' : ''}`}
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="9876543215"
                    />
                    {formErrors.phone && <span className="field-error">{formErrors.phone}</span>}
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="doc-email" className="form-label">
                      Email
                    </label>
                    <input
                      id="doc-email"
                      type="email"
                      className={`form-input ${formErrors.email ? 'has-error' : ''}`}
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="meera@medislot.com"
                    />
                    {formErrors.email && <span className="field-error">{formErrors.email}</span>}
                  </div>

                  {modalMode === 'add' && (
                    <div className="form-group">
                      <label htmlFor="doc-pass" className="form-label">
                        Login Password (optional)
                      </label>
                      <input
                        id="doc-pass"
                        type="password"
                        className={`form-input ${formErrors.password ? 'has-error' : ''}`}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        placeholder="Min 6 chars to enable login"
                      />
                      {formErrors.password && <span className="field-error">{formErrors.password}</span>}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={form.isAvailable}
                      onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                    />
                    Available for patient booking
                  </label>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    />
                    Active clinic account
                  </label>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setModalMode(null)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? 'Saving…' : modalMode === 'add' ? 'Create Doctor' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {profileView && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel modal-lg">
            <div className="modal-header">
              <h2>
                {profileView.doctor.name} — Schedule &amp; Profile
              </h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setProfileView(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="appt-details" style={{ marginBottom: '1rem' }}>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Specialization</span>
                  <span className="appt-detail-value">{profileView.doctor.specialization}</span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Consultation Fee</span>
                  <span className="appt-detail-value">₹{profileView.doctor.consultationFee}</span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Working Days</span>
                  <span className="appt-detail-value">
                    {(profileView.doctor.workingDays || []).join(', ') || 'All days'}
                  </span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Configured Slots</span>
                  <span className="appt-detail-value">
                    {(profileView.doctor.availableSlots || []).join(', ') || '09:00 – 12:30'}
                  </span>
                </div>
              </div>

              <h3 style={{ margin: '0 0 0.65rem', fontSize: '1rem' }}>Active / Scheduled Appointments</h3>
              {loadingSchedule ? (
                <Loading message="Loading doctor schedule…" />
              ) : profileView.appointments.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                  No non-cancelled appointments scheduled for this doctor.
                </p>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Ref No.</th>
                        <th>Patient</th>
                        <th>Date</th>
                        <th>Slot</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profileView.appointments.map((a) => (
                        <tr key={a._id}>
                          <td>{a.appointmentNo}</td>
                          <td>{a.patientName || 'Patient'}</td>
                          <td>{formatDateDDMMYYYY(a.date)}</td>
                          <td>{a.timeSlot}</td>
                          <td style={{ textTransform: 'capitalize' }}>{a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const id = profileView.doctor._id;
                  setProfileView(null);
                  navigate(`/admin/schedules?doctorId=${id}`);
                }}
              >
                Edit Working Days &amp; Slots
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setProfileView(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
