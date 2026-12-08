import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCircle2,
  X,
  XCircle,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import {
  cancelAppointment,
  fetchDoctorAppointments,
  fetchDoctorDashboard,
  fetchDoctorProfile,
  fetchDoctorSchedule,
  updateAppointmentStatus,
  updateDoctorAvailability,
  updateDoctorProfile,
} from '../services/api';

const WORKING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ALLOWED_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const NEXT_ACTION_LABEL = {
  booked: 'Mark Checked-In',
  'checked-in': 'Start Consultation',
  'in-consultation': 'Mark Completed',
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

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function DoctorPanel() {
  const { user, role, token, logout, updateUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const subPath = location.pathname.replace(/^\/doctor\/?/, '');
  const activeTab =
    subPath === 'appointments'
      ? 'appointments'
      : subPath === 'schedule'
        ? 'schedule'
        : subPath === 'profile'
          ? 'profile'
          : 'dashboard';

  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Dashboard state
  const [dashData, setDashData] = useState(null);
  const [loadingDash, setLoadingDash] = useState(true);

  // Appointments state
  const [appointments, setAppointments] = useState([]);
  const [loadingAppts, setLoadingAppts] = useState(false);
  const [scope, setScope] = useState('all');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailAppt, setDetailAppt] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Schedule state
  const [scheduleDate, setScheduleDate] = useState(getTodayIso());
  const [scheduleData, setScheduleData] = useState(null);
  const [loadingSched, setLoadingSched] = useState(false);
  const [schedIsAvail, setSchedIsAvail] = useState(true);
  const [schedDays, setSchedDays] = useState([...WORKING_DAYS]);
  const [schedSlots, setSchedSlots] = useState([...ALLOWED_SLOTS]);
  const [savingSched, setSavingSched] = useState(false);

  // Profile state
  const [profileForm, setProfileForm] = useState({
    name: '',
    specialization: '',
    phone: '',
    email: '',
    consultationFee: '500',
    avatar: '',
  });
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  function handleAuthError(err) {
    if (err?.status === 401) {
      logout();
      navigate('/', { replace: true });
      return true;
    }
    return false;
  }

  async function loadDashboard() {
    setLoadingDash(true);
    try {
      const res = await fetchDoctorDashboard(token);
      setDashData(res);
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Unable to load doctor dashboard.' });
      }
    } finally {
      setLoadingDash(false);
    }
  }

  async function loadAppointments() {
    setLoadingAppts(true);
    try {
      const res = await fetchDoctorAppointments(
        { scope, status: statusFilter, date: dateFilter, search: searchQuery.trim() },
        token
      );
      setAppointments(Array.isArray(res?.appointments) ? res.appointments : []);
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Unable to load appointments.' });
      }
    } finally {
      setLoadingAppts(false);
    }
  }

  async function loadSchedule(targetDate = scheduleDate) {
    setLoadingSched(true);
    try {
      const res = await fetchDoctorSchedule(targetDate, token);
      setScheduleData(res);
      if (res?.doctor) {
        setSchedIsAvail(res.doctor.isAvailable !== false);
        setSchedDays(
          Array.isArray(res.doctor.workingDays) && res.doctor.workingDays.length
            ? res.doctor.workingDays
            : [...WORKING_DAYS]
        );
        setSchedSlots(
          Array.isArray(res.doctor.availableSlots) && res.doctor.availableSlots.length
            ? res.doctor.availableSlots
            : [...ALLOWED_SLOTS]
        );
      }
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Unable to load schedule.' });
      }
    } finally {
      setLoadingSched(false);
    }
  }

  async function loadProfile() {
    setLoadingProfile(true);
    try {
      const res = await fetchDoctorProfile(token);
      if (res?.doctor) {
        setProfileForm({
          name: res.doctor.name || '',
          specialization: res.doctor.specialization || '',
          phone: res.doctor.phone || res.user?.phone || '',
          email: res.doctor.email || res.user?.email || '',
          consultationFee: String(res.doctor.consultationFee ?? 500),
          avatar: res.doctor.avatar || '',
        });
      }
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Unable to load profile.' });
      }
    } finally {
      setLoadingProfile(false);
    }
  }

  useEffect(() => {
    setFeedback({ type: '', text: '' });
    if (activeTab === 'dashboard') {
      loadDashboard();
    } else if (activeTab === 'appointments') {
      loadAppointments();
    } else if (activeTab === 'schedule') {
      loadSchedule(scheduleDate);
    } else if (activeTab === 'profile') {
      loadProfile();
    }
  }, [activeTab, token]);

  useEffect(() => {
    if (activeTab === 'appointments') {
      loadAppointments();
    }
  }, [scope, statusFilter, dateFilter]);

  useEffect(() => {
    if (activeTab === 'schedule') {
      loadSchedule(scheduleDate);
    }
  }, [scheduleDate]);

  async function handleAdvanceStatus(appt) {
    const nextStatus = NEXT_STATUS[appt.status];
    if (!nextStatus || actionBusy) return;
    setActionBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await updateAppointmentStatus(appt._id, nextStatus, token);
      const updated = res?.appointment;
      if (updated) {
        setAppointments((prev) => prev.map((a) => (a._id === appt._id ? { ...a, ...updated } : a)));
        if (detailAppt?._id === appt._id) setDetailAppt({ ...detailAppt, ...updated });
      }
      setFeedback({
        type: 'success',
        text: `Appointment ${appt.appointmentNo} moved to "${nextStatus}".`,
      });
      if (activeTab === 'dashboard') await loadDashboard();
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Status update failed.' });
      }
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget || actionBusy) return;
    setActionBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await cancelAppointment(cancelTarget._id, token);
      const updated = res?.appointment;
      if (updated) {
        setAppointments((prev) =>
          prev.map((a) => (a._id === cancelTarget._id ? { ...a, ...updated } : a))
        );
        if (detailAppt?._id === cancelTarget._id) setDetailAppt({ ...detailAppt, ...updated });
      }
      setFeedback({
        type: 'success',
        text: `Appointment ${cancelTarget.appointmentNo} cancelled.`,
      });
      setCancelTarget(null);
      if (activeTab === 'dashboard') await loadDashboard();
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Cancellation failed.' });
      }
      setCancelTarget(null);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleQuickAvailabilityToggle() {
    if (!dashData?.doctor) return;
    setFeedback({ type: '', text: '' });
    try {
      const nextVal = !dashData.doctor.isAvailable;
      const res = await updateDoctorAvailability({ isAvailable: nextVal }, token);
      setDashData((prev) => ({ ...prev, doctor: res.doctor }));
      setFeedback({
        type: 'success',
        text: `Availability updated to ${res.doctor.isAvailable ? 'Available' : 'Unavailable'}.`,
      });
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Unable to update availability.' });
      }
    }
  }

  async function handleSaveSchedule(e) {
    e.preventDefault();
    if (savingSched) return;
    setSavingSched(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await updateDoctorAvailability(
        { isAvailable: schedIsAvail, workingDays: schedDays, availableSlots: schedSlots },
        token
      );
      setScheduleData((prev) => (prev ? { ...prev, doctor: res.doctor } : prev));
      setFeedback({
        type: 'success',
        text: 'Personal availability, working days, and consultation slots saved.',
      });
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Failed to save schedule.' });
      }
    } finally {
      setSavingSched(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (savingProfile) return;
    if (!profileForm.name.trim() || !profileForm.specialization.trim()) {
      setFeedback({ type: 'error', text: 'Name and specialization are required.' });
      return;
    }
    if (profileForm.phone.trim() && !/^\d{10}$/.test(profileForm.phone.trim())) {
      setFeedback({ type: 'error', text: 'Phone must be a 10-digit number.' });
      return;
    }
    const fee = Number(profileForm.consultationFee);
    if (Number.isNaN(fee) || fee < 100 || fee > 5000) {
      setFeedback({ type: 'error', text: 'Consultation fee must be between ₹100 and ₹5000.' });
      return;
    }

    setSavingProfile(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await updateDoctorProfile(
        {
          name: profileForm.name.trim(),
          specialization: profileForm.specialization.trim(),
          phone: profileForm.phone.trim(),
          email: profileForm.email.trim(),
          consultationFee: fee,
          avatar: profileForm.avatar.trim(),
        },
        token
      );
      if (res?.user) updateUser(res.user);
      setFeedback({ type: 'success', text: 'Doctor profile updated successfully.' });
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'error', text: err?.message || 'Failed to update profile.' });
      }
    } finally {
      setSavingProfile(false);
    }
  }

  const displayName = dashData?.doctor?.name || user?.name || user?.email || 'Doctor';

  return (
    <section>
      <div className="dashboard-banner">
        <div className="dashboard-identity">
          <div className="dashboard-avatar" aria-hidden="true">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="dashboard-welcome-row">
              <span className="role-chip mint">
                <ShieldCheck size={12} />
                {role || 'doctor'}
              </span>
              <span style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                {displayName}
                {dashData?.doctor?.specialization ? ` • ${dashData.doctor.specialization}` : ''}
              </span>
            </div>
            <h1 className="page-title">
              {activeTab === 'dashboard'
                ? 'Doctor Panel'
                : activeTab === 'appointments'
                  ? 'My Assigned Appointments'
                  : activeTab === 'schedule'
                    ? 'Daily & Weekly Schedule'
                    : 'Doctor Profile'}
            </h1>
            <p className="page-subtitle">
              Manage assigned patient consultations, daily time slots, availability, and profile.
            </p>
          </div>
        </div>

        <div className="subtabs-row" style={{ marginBottom: 0 }}>
          <Link to="/doctor" className={`subtab-pill ${activeTab === 'dashboard' ? 'active' : ''}`}>
            Dashboard
          </Link>
          <Link
            to="/doctor/appointments"
            className={`subtab-pill ${activeTab === 'appointments' ? 'active' : ''}`}
          >
            Appointments
          </Link>
          <Link
            to="/doctor/schedule"
            className={`subtab-pill ${activeTab === 'schedule' ? 'active' : ''}`}
          >
            Schedule
          </Link>
          <Link
            to="/doctor/profile"
            className={`subtab-pill ${activeTab === 'profile' ? 'active' : ''}`}
          >
            Profile
          </Link>
        </div>
      </div>

      {feedback.text && (
        <div
          className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`}
          role="status"
        >
          {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ==================== TAB 1: DOCTOR DASHBOARD ==================== */}
      {activeTab === 'dashboard' && (
        <>
          {loadingDash ? (
            <div className="card">
              <Loading message="Loading doctor dashboard…" />
            </div>
          ) : dashData ? (
            <>
              <div className="kpi-grid-5">
                <div className="card kpi-card">
                  <div className="kpi-content">
                    <span className="kpi-label">Today&apos;s Appointments</span>
                    <span className="kpi-value">{dashData.stats.todayCount}</span>
                    <span className="kpi-sub">Scheduled today</span>
                  </div>
                  <div className="kpi-icon blue">
                    <CalendarDays size={20} />
                  </div>
                </div>

                <div className="card kpi-card">
                  <div className="kpi-content">
                    <span className="kpi-label">Upcoming</span>
                    <span className="kpi-value">{dashData.stats.upcomingCount}</span>
                    <span className="kpi-sub">Active consultations</span>
                  </div>
                  <div className="kpi-icon">
                    <CalendarClock size={20} />
                  </div>
                </div>

                <div className="card kpi-card">
                  <div className="kpi-content">
                    <span className="kpi-label">Completed</span>
                    <span className="kpi-value">{dashData.stats.completedCount}</span>
                    <span className="kpi-sub">Finished visits</span>
                  </div>
                  <div className="kpi-icon mint">
                    <CheckCircle2 size={20} />
                  </div>
                </div>

                <div className="card kpi-card">
                  <div className="kpi-content">
                    <span className="kpi-label">Cancelled</span>
                    <span className="kpi-value">{dashData.stats.cancelledCount}</span>
                    <span className="kpi-sub">Cancelled bookings</span>
                  </div>
                  <div className="kpi-icon slate">
                    <XCircle size={20} />
                  </div>
                </div>

                <div className="card kpi-card">
                  <div className="kpi-content">
                    <span className="kpi-label">Total Assigned</span>
                    <span className="kpi-value">{dashData.stats.totalAssigned}</span>
                    <span className="kpi-sub">All your visits</span>
                  </div>
                  <div className="kpi-icon">
                    <Stethoscope size={20} />
                  </div>
                </div>
              </div>

              <div className="doctor-sections">
                <div className="card card-padded">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.85rem',
                    }}
                  >
                    <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                      Next Upcoming Appointment
                    </h2>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={loadDashboard}
                    >
                      <RefreshCw size={14} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {!dashData.nextAppointment ? (
                    <p style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                      No upcoming appointments currently queued.
                    </p>
                  ) : (
                    <div className="appt-details" style={{ marginBottom: '1rem' }}>
                      <div className="appt-detail-item">
                        <span className="appt-detail-label">Patient</span>
                        <span className="appt-detail-value">
                          {dashData.nextAppointment.patientName || 'Patient'}
                        </span>
                      </div>
                      <div className="appt-detail-item">
                        <span className="appt-detail-label">Reference No.</span>
                        <span className="appt-detail-value">
                          {dashData.nextAppointment.appointmentNo}
                        </span>
                      </div>
                      <div className="appt-detail-item">
                        <span className="appt-detail-label">Date &amp; Slot</span>
                        <span className="appt-detail-value">
                          {formatDateDDMMYYYY(dashData.nextAppointment.date)} at{' '}
                          {dashData.nextAppointment.timeSlot}
                        </span>
                      </div>
                      <div className="appt-detail-item">
                        <span className="appt-detail-label">Visit / Status</span>
                        <span className="appt-detail-value">
                          {dashData.nextAppointment.visitType} &bull; {dashData.nextAppointment.status}
                        </span>
                      </div>
                    </div>
                  )}

                  {dashData.nextAppointment && NEXT_STATUS[dashData.nextAppointment.status] && (
                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={actionBusy}
                        onClick={() => handleAdvanceStatus(dashData.nextAppointment)}
                      >
                        <span>{NEXT_ACTION_LABEL[dashData.nextAppointment.status]}</span>
                        <ArrowRight size={14} />
                      </button>
                      <Link to="/doctor/appointments" className="btn btn-secondary btn-sm">
                        Open All Appointments
                      </Link>
                    </div>
                  )}
                </div>

                <div className="card card-padded">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                      Current Availability
                    </h2>
                    <span
                      className={`availability-pill ${
                        dashData.doctor.isAvailable !== false ? 'available' : 'unavailable'
                      }`}
                    >
                      {dashData.doctor.isAvailable !== false ? 'Available' : 'Unavailable'}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 0.9rem', fontSize: '0.88rem', color: 'var(--color-text-secondary)' }}>
                    Fee: ₹{dashData.doctor.consultationFee} &bull; Working Days:{' '}
                    {(dashData.doctor.workingDays || WORKING_DAYS).join(', ')}
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1.1rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleQuickAvailabilityToggle}
                    >
                      {dashData.doctor.isAvailable !== false
                        ? 'Pause Availability'
                        : 'Mark Available'}
                    </button>
                    <Link to="/doctor/schedule" className="btn btn-outline btn-sm">
                      Configure Slots
                    </Link>
                  </div>

                  <h3 style={{ margin: '0 0 0.5rem', fontSize: '0.96rem', fontWeight: 700 }}>
                    Today&apos;s Schedule ({dashData.todaySchedule.length})
                  </h3>
                  {dashData.todaySchedule.length === 0 ? (
                    <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                      No appointments scheduled for today.
                    </p>
                  ) : (
                    <div className="doctor-mini-list">
                      {dashData.todaySchedule.map((a) => (
                        <div key={a._id} className="doctor-mini-row">
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                              {a.timeSlot} — {a.patientName || 'Patient'}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                              {a.appointmentNo} &bull; {a.visitType}
                            </div>
                          </div>
                          <span
                            className="status-badge"
                            style={STATUS_BADGE_MAP[a.status] || STATUS_BADGE_MAP.booked}
                          >
                            {a.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </>
      )}

      {/* ==================== TAB 2: MY APPOINTMENTS ==================== */}
      {activeTab === 'appointments' && (
        <>
          <div className="subtabs-row">
            {[
              ['all', 'All Assigned'],
              ['today', 'Today'],
              ['upcoming', 'Upcoming'],
              ['past', 'Past'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`subtab-pill ${scope === val ? 'active' : ''}`}
                onClick={() => setScope(val)}
              >
                {label}
              </button>
            ))}
          </div>

          <form
            className="card toolbar-card"
            onSubmit={(e) => {
              e.preventDefault();
              loadAppointments();
            }}
          >
            <div className="toolbar-filters">
              <div className="search-box">
                <Search size={15} className="input-icon" />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search patient name or ref no…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary btn-sm">
                Search
              </button>

              <select
                aria-label="Filter by status"
                className="form-select"
                style={{ width: '165px', padding: '0.5rem 0.7rem' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {['All', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'].map(
                  (s) => (
                    <option key={s} value={s}>
                      Status: {s}
                    </option>
                  )
                )}
              </select>

              <input
                aria-label="Filter by date"
                type="date"
                className="form-input"
                style={{ width: '155px', padding: '0.46rem 0.65rem' }}
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setScope('all');
                  setStatusFilter('All');
                  setDateFilter('');
                  setSearchQuery('');
                }}
              >
                Reset
              </button>
            </div>

            <button type="button" className="btn btn-outline btn-sm" onClick={loadAppointments}>
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
          </form>

          {loadingAppts ? (
            <div className="card">
              <Loading message="Loading assigned appointments…" />
            </div>
          ) : appointments.length === 0 ? (
            <div className="card empty-state">
              <div className="empty-state-icon">
                <CalendarCheck size={24} />
              </div>
              <h3>No Assigned Appointments</h3>
              <p>No appointments match your current filter selection.</p>
            </div>
          ) : (
            <div className="card">
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ref No.</th>
                      <th>Patient</th>
                      <th>Date &amp; Slot</th>
                      <th>Visit / Fee</th>
                      <th>Status</th>
                      <th>Consultation Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appointments.map((appt) => {
                      const nextStatus = NEXT_STATUS[appt.status];
                      return (
                        <tr key={appt._id}>
                          <td>
                            <strong>{appt.appointmentNo}</strong>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700 }}>{appt.patientName || 'Patient'}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                              {appt.patientPhone || appt.patientEmail || ''}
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
                            <div style={{ fontWeight: 700 }}>₹{appt.fee}</div>
                          </td>
                          <td>
                            <span
                              className="status-badge"
                              style={STATUS_BADGE_MAP[appt.status] || STATUS_BADGE_MAP.booked}
                            >
                              {appt.status}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setDetailAppt(appt)}
                              >
                                <Eye size={14} />
                                <span>Details</span>
                              </button>

                              {nextStatus && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={actionBusy}
                                  onClick={() => handleAdvanceStatus(appt)}
                                >
                                  <span>{NEXT_ACTION_LABEL[appt.status]}</span>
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
            </div>
          )}
        </>
      )}

      {/* ==================== TAB 3: DOCTOR SCHEDULE ==================== */}
      {activeTab === 'schedule' && (
        <>
          {loadingSched ? (
            <div className="card">
              <Loading message="Loading daily & weekly schedule…" />
            </div>
          ) : (
            <div className="doctor-sections">
              <div className="card card-padded">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    marginBottom: '1rem',
                  }}
                >
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                      Daily Slots ({formatDateDDMMYYYY(scheduleDate)})
                    </h2>
                    <p style={{ margin: '0.15rem 0 0', fontSize: '0.84rem', color: 'var(--color-text-secondary)' }}>
                      Booked slots show assigned patient; open slots are available for booking.
                    </p>
                  </div>
                  <input
                    aria-label="Select schedule date"
                    type="date"
                    className="form-input"
                    style={{ width: '165px', padding: '0.45rem 0.65rem' }}
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                  />
                </div>

                <div className="schedule-slot-grid" style={{ marginBottom: '1.5rem' }}>
                  {ALLOWED_SLOTS.map((slot) => {
                    const bookedAppt = (scheduleData?.dailyAppointments || []).find(
                      (a) => a.timeSlot === slot
                    );
                    const isOffered = schedSlots.includes(slot);
                    const cls = bookedAppt
                      ? 'schedule-slot-card booked'
                      : !isOffered
                        ? 'schedule-slot-card off'
                        : 'schedule-slot-card';
                    return (
                      <div key={slot} className={cls}>
                        <div style={{ fontWeight: 800, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Clock size={14} />
                          {slot}
                        </div>
                        {bookedAppt ? (
                          <>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                              {bookedAppt.patientName || 'Patient'}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                              {bookedAppt.visitType} &bull; {bookedAppt.status}
                            </div>
                          </>
                        ) : (
                          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                            {isOffered ? 'Available' : 'Slot Disabled'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <h3 style={{ margin: '0 0 0.65rem', fontSize: '1rem', fontWeight: 700 }}>
                  7-Day Weekly Appointments ({(scheduleData?.weeklyAppointments || []).length})
                </h3>
                {(scheduleData?.weeklyAppointments || []).length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: '0.88rem' }}>
                    No appointments scheduled in the 7-day window starting {formatDateDDMMYYYY(scheduleDate)}.
                  </p>
                ) : (
                  <div className="doctor-mini-list">
                    {scheduleData.weeklyAppointments.map((a) => (
                      <div key={a._id} className="doctor-mini-row">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                            {formatDateDDMMYYYY(a.date)} at {a.timeSlot} — {a.patientName || 'Patient'}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                            {a.appointmentNo} &bull; {a.visitType}
                          </div>
                        </div>
                        <span
                          className="status-badge"
                          style={STATUS_BADGE_MAP[a.status] || STATUS_BADGE_MAP.booked}
                        >
                          {a.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form className="card card-padded" onSubmit={handleSaveSchedule}>
                <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.1rem', fontWeight: 700 }}>
                  Manage Personal Availability
                </h2>
                <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                  Changes reflect immediately on the Patient Book Appointment page. Active booked slots
                  cannot be disabled.
                </p>

                <div className="form-group">
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={schedIsAvail}
                      onChange={(e) => setSchedIsAvail(e.target.checked)}
                    />
                    Accepting New Appointments
                  </label>
                </div>

                <div className="form-group">
                  <span className="form-label">Working Days</span>
                  <div className="chip-toggle-group">
                    {WORKING_DAYS.map((day) => (
                      <button
                        key={day}
                        type="button"
                        className={`chip-toggle ${schedDays.includes(day) ? 'active' : ''}`}
                        onClick={() =>
                          setSchedDays((prev) =>
                            prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                          )
                        }
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <span className="form-label">Offered Time Slots</span>
                  <div className="chip-toggle-group">
                    {ALLOWED_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        className={`chip-toggle ${schedSlots.includes(slot) ? 'active' : ''}`}
                        onClick={() =>
                          setSchedSlots((prev) =>
                            prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
                          )
                        }
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <button type="submit" className="btn btn-primary" disabled={savingSched}>
                  {savingSched ? 'Saving…' : 'Save Availability'}
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* ==================== TAB 4: DOCTOR PROFILE ==================== */}
      {activeTab === 'profile' && (
        <>
          {loadingProfile ? (
            <div className="card">
              <Loading message="Loading doctor profile…" />
            </div>
          ) : (
            <div className="card card-padded" style={{ maxWidth: '680px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.1rem' }}>
                <UserCircle2 size={22} style={{ color: 'var(--color-primary)' }} />
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
                    Doctor Profile Settings
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                    Update your permitted public directory &amp; contact details.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} noValidate>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="dp-name" className="form-label">
                      Doctor Name
                    </label>
                    <input
                      id="dp-name"
                      type="text"
                      className="form-input"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="dp-spec" className="form-label">
                      Specialization
                    </label>
                    <input
                      id="dp-spec"
                      type="text"
                      className="form-input"
                      value={profileForm.specialization}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, specialization: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="dp-phone" className="form-label">
                      Phone (10 digits)
                    </label>
                    <input
                      id="dp-phone"
                      type="text"
                      className="form-input"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="dp-fee" className="form-label">
                      Consultation Fee (₹100–5000)
                    </label>
                    <input
                      id="dp-fee"
                      type="number"
                      min={100}
                      max={5000}
                      className="form-input"
                      value={profileForm.consultationFee}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, consultationFee: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="dp-email" className="form-label">
                      Clinic Contact Email
                    </label>
                    <input
                      id="dp-email"
                      type="email"
                      className="form-input"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="dp-avatar" className="form-label">
                      Profile Image URL (optional)
                    </label>
                    <input
                      id="dp-avatar"
                      type="url"
                      className="form-input"
                      value={profileForm.avatar}
                      onChange={(e) => setProfileForm({ ...profileForm, avatar: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>
                </div>

                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Saving Profile…' : 'Save Doctor Profile'}
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* Appointment Details Modal */}
      {detailAppt && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h2>Appointment Details — {detailAppt.appointmentNo}</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setDetailAppt(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="appt-details">
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Patient Name</span>
                  <span className="appt-detail-value">{detailAppt.patientName || '—'}</span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Patient Contact</span>
                  <span className="appt-detail-value" style={{ textTransform: 'none' }}>
                    {detailAppt.patientPhone || detailAppt.patientEmail || '—'}
                  </span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Date &amp; Slot</span>
                  <span className="appt-detail-value">
                    {formatDateDDMMYYYY(detailAppt.date)} at {detailAppt.timeSlot}
                  </span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Visit Type &amp; Fee</span>
                  <span className="appt-detail-value">
                    {detailAppt.visitType} &bull; ₹{detailAppt.fee}
                  </span>
                </div>
                <div className="appt-detail-item">
                  <span className="appt-detail-label">Status</span>
                  <span className="appt-detail-value">{detailAppt.status}</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setDetailAppt(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Assigned Appointment"
        message={
          cancelTarget
            ? `Cancel appointment ${cancelTarget.appointmentNo} with ${cancelTarget.patientName || 'this patient'}?`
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
