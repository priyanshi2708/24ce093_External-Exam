import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  Stethoscope,
  Video,
} from 'lucide-react';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { createAppointment, fetchDoctors } from '../services/api';

const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatAvailability(doctor) {
  if (typeof doctor?.availability === 'string' && doctor.availability.trim()) {
    return doctor.availability;
  }
  if (Array.isArray(doctor?.availableDays) && doctor.availableDays.length > 0) {
    return doctor.availableDays.join(', ');
  }
  if (typeof doctor?.schedule === 'string' && doctor.schedule.trim()) {
    return doctor.schedule;
  }
  if (doctor?.isAvailable === false) {
    return 'Currently unavailable';
  }
  return 'Mon – Sat (09:00 – 13:00)';
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorsError, setDoctorsError] = useState('');

  // Controlled form inputs
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [visitType, setVisitType] = useState('in-person');

  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingConfirmation, setBookingConfirmation] = useState(null);

  async function loadDoctors() {
    setLoadingDoctors(true);
    setDoctorsError('');
    try {
      const response = await fetchDoctors(token);
      const list = Array.isArray(response)
        ? response
        : response?.doctors || response?.data?.doctors || response?.data || [];
      setDoctors(Array.isArray(list) ? list : []);
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setDoctorsError(err?.message || 'Unable to load doctors. Please try again.');
    } finally {
      setLoadingDoctors(false);
    }
  }

  useEffect(() => {
    loadDoctors();
  }, [token]);

  // Derived during render (never stored in a separate useState)
  const selectedDoctor = doctors.find((d) => (d._id || d.id) === doctorId) || null;
  const baseConsultationFee = Number(
    selectedDoctor?.consultationFee ?? selectedDoctor?.fee ?? 0
  );
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(baseConsultationFee * 0.8)
      : baseConsultationFee
    : null;

  function validateBookingForm() {
    const errors = {};
    if (!doctorId) {
      errors.doctorId = 'Please select a doctor.';
    }
    if (!date) {
      errors.date = 'Please choose an appointment date.';
    } else if (date < getTodayDateString()) {
      errors.date = 'Appointment date cannot be in the past.';
    }
    if (!timeSlot) {
      errors.timeSlot = 'Please select a time slot.';
    }
    if (!visitType) {
      errors.visitType = 'Please choose a visit type.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setSubmitError('');
    setBookingConfirmation(null);

    if (!validateBookingForm()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        doctorId,
        date,
        timeSlot,
        visitType,
      };
      const response = await createAppointment(payload, token);
      const created = response?.appointment || response?.data?.appointment || response?.data || response;
      const appointmentNo = created?.appointmentNo || response?.appointmentNo || 'Confirmed';

      setBookingConfirmation({
        appointmentNo,
        doctorName: selectedDoctor?.name || created?.doctorName || 'Selected Doctor',
        date,
        timeSlot,
        visitType,
        fee: created?.fee ?? payableFee,
      });

      setTimeSlot('');
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setSubmitError(err?.message || 'Could not complete your booking. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="page-eyebrow">
            <Stethoscope size={13} />
            Appointment Scheduling
          </span>
          <h1 className="page-title">Book a Clinic Appointment</h1>
          <p className="page-subtitle">
            Choose your specialist, pick an available 30-minute slot, and confirm instantly.
          </p>
        </div>

        <Link to="/my-appointments" className="btn btn-secondary">
          View My Appointments
        </Link>
      </div>

      {bookingConfirmation && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <strong>Appointment Booked Successfully!</strong>{' '}
            Reference Number: <strong>{bookingConfirmation.appointmentNo}</strong>
            <div style={{ fontSize: '0.86rem', marginTop: '0.25rem' }}>
              {bookingConfirmation.doctorName} &bull; {bookingConfirmation.date} at{' '}
              {bookingConfirmation.timeSlot} ({bookingConfirmation.visitType}) &bull; Server Fee: ₹
              {bookingConfirmation.fee}
            </div>
          </div>
          <Link to="/my-appointments" className="btn btn-primary btn-sm">
            Track Status
          </Link>
        </div>
      )}

      <div className="booking-grid">
        {/* Left Column: Doctor Directory */}
        <div className="card card-padded">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1rem',
              gap: '0.75rem',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
                1. Select a Specialist
              </h2>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                Click any doctor card below to select them for your visit.
              </p>
            </div>
            {!loadingDoctors && (
              <button type="button" className="btn btn-outline btn-sm" onClick={loadDoctors}>
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>
            )}
          </div>

          {loadingDoctors ? (
            <Loading message="Loading clinic specialists…" />
          ) : doctorsError ? (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <div>{doctorsError}</div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ marginTop: '0.6rem' }}
                  onClick={loadDoctors}
                >
                  Retry
                </button>
              </div>
            </div>
          ) : doctors.length === 0 ? (
            <div className="empty-state">
              <p>No doctors are currently listed by the clinic.</p>
            </div>
          ) : (
            <div className="doctor-list">
              {doctors.map((doc) => {
                const id = doc._id || doc.id;
                const isSelected = doctorId === id;
                const fee = doc.consultationFee ?? doc.fee ?? 0;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`doctor-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      setDoctorId(id);
                      if (formErrors.doctorId) {
                        setFormErrors((prev) => ({ ...prev, doctorId: '' }));
                      }
                    }}
                  >
                    <div className="doctor-option-top">
                      <div>
                        <h3 className="doctor-name">{doc.name}</h3>
                        <div className="doctor-spec">{doc.specialization || 'General Medicine'}</div>
                      </div>
                      <span className="doctor-fee-tag">₹{fee} / visit</span>
                    </div>

                    <div className="doctor-availability">
                      <Clock size={14} />
                      <span>Availability: {formatAvailability(doc)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {formErrors.doctorId && (
            <span className="field-error" style={{ display: 'block', marginTop: '0.6rem' }}>
              {formErrors.doctorId}
            </span>
          )}
        </div>

        {/* Right Column: Booking Form */}
        <form className="card card-padded" onSubmit={handleSubmit} noValidate>
          <h2 style={{ margin: '0 0 1rem', fontSize: '1.15rem', fontWeight: 700 }}>
            2. Visit Details &amp; Slot
          </h2>

          {submitError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{submitError}</span>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="booking-doctor-select" className="form-label">
              Selected Doctor
            </label>
            <select
              id="booking-doctor-select"
              className={`form-select ${formErrors.doctorId ? 'has-error' : ''}`}
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                if (formErrors.doctorId) {
                  setFormErrors((prev) => ({ ...prev, doctorId: '' }));
                }
              }}
            >
              <option value="">-- Choose a doctor --</option>
              {doctors.map((doc) => {
                const id = doc._id || doc.id;
                return (
                  <option key={id} value={id}>
                    {doc.name} ({doc.specialization || 'Specialist'}) — ₹
                    {doc.consultationFee ?? doc.fee ?? 0}
                  </option>
                );
              })}
            </select>
            {formErrors.doctorId && <span className="field-error">{formErrors.doctorId}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="booking-date" className="form-label">
              Preferred Date
            </label>
            <div className="input-wrapper">
              <Calendar size={17} className="input-icon" />
              <input
                id="booking-date"
                type="date"
                min={getTodayDateString()}
                className={`form-input with-icon ${formErrors.date ? 'has-error' : ''}`}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (formErrors.date) {
                    setFormErrors((prev) => ({ ...prev, date: '' }));
                  }
                }}
              />
            </div>
            {formErrors.date && <span className="field-error">{formErrors.date}</span>}
          </div>

          <div className="form-group">
            <span className="form-label">Time Slot</span>
            <div className="slot-grid" role="group" aria-label="Available time slots">
              {ALLOWED_TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={`slot-btn ${timeSlot === slot ? 'selected' : ''}`}
                  onClick={() => {
                    setTimeSlot(slot);
                    if (formErrors.timeSlot) {
                      setFormErrors((prev) => ({ ...prev, timeSlot: '' }));
                    }
                  }}
                >
                  {slot}
                </button>
              ))}
            </div>
            {formErrors.timeSlot && <span className="field-error">{formErrors.timeSlot}</span>}
          </div>

          <div className="form-group">
            <span className="form-label">Visit Type</span>
            <div className="visit-type-grid" role="group" aria-label="Visit type">
              <button
                type="button"
                className={`visit-type-btn ${visitType === 'in-person' ? 'selected' : ''}`}
                onClick={() => setVisitType('in-person')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                  <MapPin size={16} />
                  in-person
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                  100% fee
                </span>
              </button>

              <button
                type="button"
                className={`visit-type-btn ${visitType === 'video' ? 'selected' : ''}`}
                onClick={() => setVisitType('video')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                  <Video size={16} />
                  video
                </span>
                <span className="visit-discount-pill">20% OFF</span>
              </button>
            </div>
            {formErrors.visitType && <span className="field-error">{formErrors.visitType}</span>}
          </div>

          <div className="fee-summary-box" aria-live="polite">
            <div>
              <div className="fee-summary-label">Payable fee: ₹{payableFee !== null ? payableFee : '—'}</div>
              <div style={{ fontSize: '0.77rem', color: 'var(--color-text-secondary)' }}>
                {visitType === 'video'
                  ? '80% of consultation fee (rounded to nearest rupee)'
                  : 'Standard in-person clinic consultation fee'}
              </div>
            </div>
            <div className="fee-summary-value">₹{payableFee !== null ? payableFee : '—'}</div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.78rem 1.2rem' }}
            disabled={isSubmitting || loadingDoctors}
          >
            {isSubmitting ? 'Confirming Appointment…' : 'Confirm Appointment'}
          </button>
        </form>
      </div>
    </section>
  );
}
