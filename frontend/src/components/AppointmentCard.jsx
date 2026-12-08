import { Calendar, Clock, MapPin, Video, XCircle } from 'lucide-react';

const STATUS_BADGE_MAP = {
  booked: {
    backgroundColor: '#EFF6FF',
    color: '#1D4ED8',
    borderColor: '#BFDBFE',
  },
  'checked-in': {
    backgroundColor: '#F0FDFA',
    color: '#0F766E',
    borderColor: '#99F6E4',
  },
  'in-consultation': {
    backgroundColor: '#FFF7ED',
    color: '#C2410C',
    borderColor: '#FED7AA',
  },
  completed: {
    backgroundColor: '#ECFDF5',
    color: '#15803D',
    borderColor: '#BBF7D0',
  },
  cancelled: {
    backgroundColor: '#F3F4F6',
    color: '#4B5563',
    borderColor: '#D1D5DB',
  },
};

function formatDateDDMMYYYY(rawDate) {
  if (!rawDate) return '—';

  const str = String(rawDate).trim();
  const isoDateMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDateMatch) {
    const [, year, month, day] = isoDateMatch;
    return `${day}/${month}/${year}`;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    return str;
  }

  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
}

function getInitials(name) {
  if (!name) return 'DR';
  const cleaned = String(name).replace(/^dr\.?\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  patientName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const normalizedStatus = (status || 'booked').toLowerCase();
  const badgeStyle = STATUS_BADGE_MAP[normalizedStatus] || STATUS_BADGE_MAP.booked;
  const isVideo = (visitType || '').toLowerCase() === 'video';
  const canCancel = normalizedStatus === 'booked';

  return (
    <article className="card appointment-card">
      <div className="appt-card-header">
        <div className="appt-doctor-row">
          <div className="appt-avatar" aria-hidden="true">
            {getInitials(doctorName)}
          </div>
          <div>
            <span className="appt-no">{appointmentNo || 'Pending No.'}</span>
            <h3 className="appt-doctor">{doctorName || 'Assigned Doctor'}</h3>
            {patientName && (
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                Patient: {patientName}
              </div>
            )}
          </div>
        </div>

        <div className="appt-badges">
          {isVideo && (
            <span className="video-tag">
              <Video size={12} />
              VIDEO
            </span>
          )}
          <span className="status-badge" style={badgeStyle}>
            {normalizedStatus}
          </span>
        </div>
      </div>

      <div className="appt-details">
        <div className="appt-detail-item">
          <span className="appt-detail-label">Date</span>
          <span className="appt-detail-value">
            <Calendar size={14} />
            {formatDateDDMMYYYY(date)}
          </span>
        </div>

        <div className="appt-detail-item">
          <span className="appt-detail-label">Time Slot</span>
          <span className="appt-detail-value">
            <Clock size={14} />
            {timeSlot || '—'}
          </span>
        </div>

        <div className="appt-detail-item">
          <span className="appt-detail-label">Visit Type</span>
          <span className="appt-detail-value">
            {isVideo ? <Video size={14} /> : <MapPin size={14} />}
            {visitType || 'in-person'}
          </span>
        </div>

        <div className="appt-detail-item">
          <span className="appt-detail-label">Consultation Fee</span>
          <span className="appt-detail-value">₹{fee ?? '—'}</span>
        </div>
      </div>

      <div className="appt-card-footer">
        <span className="appt-fee">Fee: ₹{fee ?? '—'}</span>

        {canCancel && typeof onCancel === 'function' && (
          <button
            type="button"
            className="btn btn-danger-soft btn-sm"
            onClick={() => onCancel(appointmentNo)}
          >
            <XCircle size={15} />
            <span>Cancel</span>
          </button>
        )}
      </div>
    </article>
  );
}
