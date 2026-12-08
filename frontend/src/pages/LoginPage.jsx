import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, token, role, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validateForm() {
    const errors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 4) {
      errors.password = 'Password must be at least 4 characters.';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setApiError('');
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const authResult = await login(email.trim(), password);
      if (authResult.role === 'doctor') {
        navigate('/doctor', { replace: true });
      } else {
        navigate('/my-appointments', { replace: true });
      }
    } catch (err) {
      setApiError(err?.message || 'Login failed. Please check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const dashboardPath = role === 'doctor' ? '/doctor' : '/my-appointments';

  return (
    <section className="login-layout">
      <div className="login-hero">
        <div className="hero-badge">
          <Sparkles size={14} />
          <span>Multi-Speciality Clinic Platform</span>
        </div>

        <h1 className="hero-title">Book verified clinic slots in seconds, zero phone queues.</h1>
        <p className="hero-subtitle">
          MediSlot gives patients instant slot confirmation, live fee clarity, and seamless visit
          tracking while empowering doctors with structured consultation workflows.
        </p>

        <div className="hero-features">
          <div className="hero-feature-item">
            <CalendarCheck2 size={18} className="hero-feature-icon" />
            <span>Conflict-free 30-minute doctor time slots</span>
          </div>
          <div className="hero-feature-item">
            <Video size={18} className="hero-feature-icon" />
            <span>In-person &amp; 20% discounted video consultations</span>
          </div>
          <div className="hero-feature-item">
            <ShieldCheck size={18} className="hero-feature-icon" />
            <span>Role-based access for patients and clinic doctors</span>
          </div>
        </div>
      </div>

      <div className="card login-card">
        <div className="login-card-header">
          <h2>Sign in to MediSlot</h2>
          <p>Enter your registered clinic email and password to continue.</p>
        </div>

        {token && (
          <div className="alert alert-info">
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <div>
                Signed in as <strong>{user?.name || user?.email || 'User'}</strong> ({role || 'patient'}).
              </div>
              <Link
                to={dashboardPath}
                className="btn btn-secondary btn-sm"
                style={{ marginTop: '0.55rem' }}
              >
                <span>Continue to Dashboard</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}

        {apiError && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{apiError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="login-email" className="form-label">
              Email Address
            </label>
            <div className="input-wrapper">
              <Mail size={17} className="input-icon" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@clinic.com"
                className={`form-input with-icon ${validationErrors.email ? 'has-error' : ''}`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationErrors.email) {
                    setValidationErrors((prev) => ({ ...prev, email: '' }));
                  }
                }}
              />
            </div>
            {validationErrors.email && <span className="field-error">{validationErrors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="login-password" className="form-label">
              Password
            </label>
            <div className="input-wrapper">
              <Lock size={17} className="input-icon" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                className={`form-input with-icon ${validationErrors.password ? 'has-error' : ''}`}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationErrors.password) {
                    setValidationErrors((prev) => ({ ...prev, password: '' }));
                  }
                }}
              />
            </div>
            {validationErrors.password && (
              <span className="field-error">{validationErrors.password}</span>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.78rem 1.2rem' }}
            disabled={submitting}
          >
            {submitting ? 'Signing in…' : 'Login'}
            {!submitting && <ArrowRight size={16} />}
          </button>
        </form>
      </div>
    </section>
  );
}
