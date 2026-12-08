import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CalendarClock, CheckCircle2, RefreshCw } from 'lucide-react';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import {
  fetchAdminDoctorSchedule,
  fetchAdminDoctors,
  updateAdminDoctorSchedule,
} from '../services/api';

const WORKING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ALLOWED_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

function formatDateDDMMYYYY(rawDate) {
  if (!rawDate) return '—';
  const match = String(rawDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return String(rawDate);
}

export default function AdminSchedulesPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [doctors, setDoctors] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get('doctorId') || '');
  const [onlyUnavailable, setOnlyUnavailable] = useState(false);

  const [isAvailable, setIsAvailable] = useState(true);
  const [workingDays, setWorkingDays] = useState([...WORKING_DAYS]);
  const [availableSlots, setAvailableSlots] = useState([...ALLOWED_SLOTS]);
  const [doctorAppointments, setDoctorAppointments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function loadDoctorsList() {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminDoctors({}, token);
      const list = Array.isArray(res?.doctors) ? res.doctors : [];
      setDoctors(list);
      if (list.length > 0) {
        const initialId =
          selectedId && list.some((d) => d._id === selectedId) ? selectedId : list[0]._id;
        setSelectedId(initialId);
      }
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err?.message || 'Unable to load doctor schedules.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDoctorsList();
  }, [token]);

  useEffect(() => {
    let active = true;
    async function loadSelectedSchedule() {
      if (!selectedId) return;
      try {
        const res = await fetchAdminDoctorSchedule(selectedId, token);
        if (!active) return;
        const doc = res?.doctor;
        if (doc) {
          setIsAvailable(doc.isAvailable !== false);
          setWorkingDays(
            Array.isArray(doc.workingDays) && doc.workingDays.length > 0
              ? doc.workingDays
              : [...WORKING_DAYS]
          );
          setAvailableSlots(
            Array.isArray(doc.availableSlots) && doc.availableSlots.length > 0
              ? doc.availableSlots
              : [...ALLOWED_SLOTS]
          );
        }
        setDoctorAppointments(Array.isArray(res?.appointments) ? res.appointments : []);
      } catch {
        if (active) setDoctorAppointments([]);
      }
    }
    loadSelectedSchedule();
    return () => {
      active = false;
    };
  }, [selectedId, token]);

  function toggleDay(day) {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  function toggleSlot(slot) {
    setAvailableSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
    );
  }

  async function handleSaveSchedule(e) {
    e.preventDefault();
    if (!selectedId || saving) return;

    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await updateAdminDoctorSchedule(
        selectedId,
        { isAvailable, workingDays, availableSlots },
        token
      );
      setDoctors((prev) => prev.map((d) => (d._id === selectedId ? { ...d, ...res.doctor } : d)));
      setFeedback({
        type: 'success',
        text: `Saved schedule & availability for ${res.doctor.name}. Patient booking cache refreshed.`,
      });
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setFeedback({ type: 'error', text: err?.message || 'Unable to update schedule.' });
    } finally {
      setSaving(false);
    }
  }

  const visibleDoctors = onlyUnavailable
    ? doctors.filter((d) => d.isAvailable === false || d.isActive === false)
    : doctors;

  const selectedDoctor = doctors.find((d) => d._id === selectedId) || null;

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="page-eyebrow">
            <CalendarClock size={13} />
            Schedule &amp; Availability Control
          </span>
          <h1 className="page-title">Doctor Availability &amp; Schedules</h1>
          <p className="page-subtitle">
            Configure working days, allowed time slots, and clinic availability. Changes immediately
            reflect on the Patient Book Appointment page.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button
            type="button"
            className={`btn btn-sm ${onlyUnavailable ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setOnlyUnavailable((prev) => !prev)}
          >
            {onlyUnavailable ? 'Showing Unavailable Only' : 'Filter Unavailable'}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadDoctorsList}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`} role="status">
          {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {loading ? (
        <div className="card">
          <Loading message="Loading doctor schedules…" />
        </div>
      ) : error ? (
        <div className="card card-padded">
          <div className="alert alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      ) : (
        <div className="booking-grid">
          <div className="card card-padded">
            <h2 style={{ margin: '0 0 0.85rem', fontSize: '1.1rem', fontWeight: 700 }}>
              Clinic Specialists ({visibleDoctors.length})
            </h2>
            {visibleDoctors.length === 0 ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>No unavailable doctors found.</p>
            ) : (
              <div className="doctor-list">
                {visibleDoctors.map((doc) => {
                  const avail = doc.isAvailable !== false && doc.isActive !== false;
                  return (
                    <button
                      key={doc._id}
                      type="button"
                      className={`doctor-option ${selectedId === doc._id ? 'selected' : ''}`}
                      onClick={() => {
                        setSelectedId(doc._id);
                        setFeedback({ type: '', text: '' });
                      }}
                    >
                      <div className="doctor-card-body">
                        <div className="doctor-option-top">
                          <div>
                            <h3 className="doctor-name">{doc.name}</h3>
                            <div className="doctor-spec">{doc.specialization}</div>
                          </div>
                          <span className={`availability-pill ${avail ? 'available' : 'unavailable'}`}>
                            {avail ? 'Available' : 'Unavailable'}
                          </span>
                        </div>
                        <div className="doctor-availability" style={{ marginTop: '0.45rem' }}>
                          Days: {(doc.workingDays || WORKING_DAYS).join(', ')} &bull;{' '}
                          {(doc.availableSlots || ALLOWED_SLOTS).length} slots
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <form className="card card-padded" onSubmit={handleSaveSchedule}>
            <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.1rem', fontWeight: 700 }}>
              {selectedDoctor ? `Configure: ${selectedDoctor.name}` : 'Select a Doctor'}
            </h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
              Slots with existing active bookings cannot be removed until cancelled or completed.
            </p>

            {selectedDoctor && (
              <>
                <div className="form-group">
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                    />
                    Doctor Available for New Bookings
                  </label>
                </div>

                <div className="form-group">
                  <span className="form-label">Working Days</span>
                  <div className="chip-toggle-group">
                    {WORKING_DAYS.map((day) => (
                      <button
                        key={day}
                        type="button"
                        className={`chip-toggle ${workingDays.includes(day) ? 'active' : ''}`}
                        onClick={() => toggleDay(day)}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <span className="form-label">Allowed Consultation Slots</span>
                  <div className="chip-toggle-group">
                    {ALLOWED_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        className={`chip-toggle ${availableSlots.includes(slot) ? 'active' : ''}`}
                        onClick={() => toggleSlot(slot)}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving Schedule…' : 'Save Availability & Schedule'}
                </button>

                <hr style={{ border: 'none', borderTop: '1px solid var(--color-border)', margin: '1.25rem 0' }} />

                <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.96rem', fontWeight: 700 }}>
                  Booked / Active Slots ({doctorAppointments.length})
                </h3>
                {doctorAppointments.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                    No active appointments booked for this doctor.
                  </p>
                ) : (
                  <div className="doctor-mini-list">
                    {doctorAppointments.slice(0, 6).map((appt) => (
                      <div key={appt._id} className="doctor-mini-row">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                            {formatDateDDMMYYYY(appt.date)} at {appt.timeSlot}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                            {appt.patientName || 'Patient'} &bull; {appt.appointmentNo}
                          </div>
                        </div>
                        <span className="role-chip">{appt.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </form>
        </div>
      )}
    </section>
  );
}
