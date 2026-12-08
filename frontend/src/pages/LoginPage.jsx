import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, token, role, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      } else if (authResult.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/my-appointments', { replace: true });
      }
    } catch (err) {
      setApiError(err?.message || 'Login failed. Please check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const dashboardPath =
    role === 'doctor' ? '/doctor' : role === 'admin' ? '/admin' : '/my-appointments';

  return (
    <section className="login-shell">
      <div className="login-visual-panel">
        <img
          src="/assets/clinic-hero.jpg"
          alt="Physician consulting with a patient at MediSlot Clinic"
          className="login-hero-img"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div className="login-hero-overlay" aria-hidden="true" />

        <div className="login-visual-top">
          <div className="hero-badge">
            <Sparkles size={14} />
            <span>MediSlot Multi-Speciality Clinic</span>
          </div>
        </div>

        <div className="login-visual-bottom">
          <h1 className="hero-title">Healthcare appointments, made simpler.</h1>
          <p className="hero-subtitle">
            Reserve verified 30-minute specialist slots, track live visit updates, and manage
            in-person or video consultations without phone queues.
          </p>

          <div className="hero-trust-row">
            <span className="hero-trust-pill">
              <CalendarCheck2 size={14} />
              Conflict-Free Slots
            </span>
            <span className="hero-trust-pill">
              <Video size={14} />
              20% Off Video Visits
            </span>
            <span className="hero-trust-pill">
              <ShieldCheck size={14} />
              Role-Based Portal
            </span>
          </div>
        </div>
      </div>

      <div className="login-form-panel">
        <div className="login-brand-row">
          <span className="brand-mark" aria-hidden="true">
            <Stethoscope size={18} />
          </span>
          <div className="brand-text-group">
            <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--color-primary)' }}>
              MediSlot
            </span>
            <span className="brand-tagline">Patient &amp; Doctor Access</span>
          </div>
        </div>

        <div className="login-card-header">
          <h2>Welcome back</h2>
          <p>Sign in with your clinic email and password to continue.</p>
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
                placeholder="you@medislot.com"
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
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                className={`form-input with-icon with-right-icon ${validationErrors.password ? 'has-error' : ''}`}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationErrors.password) {
                    setValidationErrors((prev) => ({ ...prev, password: '' }));
                  }
                }}
              />
              <button
                type="button"
                className="password-toggle-btn"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {validationErrors.password && (
              <span className="field-error">{validationErrors.password}</span>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.8rem 1.2rem' }}
            disabled={submitting}
          >
            {submitting ? 'Signing in…' : 'Login'}
            {!submitting && <ArrowRight size={16} />}
          </button>
        </form>

        <div className="login-footer-note">
          <span>Encrypted JWT authentication</span>
          <span>Patient &bull; Doctor &bull; Admin</span>
        </div>
      </div>
    </section>
  );
}
