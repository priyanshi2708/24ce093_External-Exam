import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ShieldCheck, UserCircle2 } from 'lucide-react';
import Loading from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { fetchMyProfile, updateMyProfile } from '../services/api';

export default function AdminProfilePage() {
  const { token, logout, updateUser } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetchMyProfile(token);
        if (!active) return;
        setProfile(res.user);
        setName(res.user?.name || '');
        setPhone(res.user?.phone || '');
      } catch (err) {
        if (err?.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (active) setFeedback({ type: 'error', text: err?.message || 'Unable to load profile.' });
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSave(e) {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'Name is required.' });
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      setFeedback({ type: 'error', text: 'Phone must be a 10-digit number.' });
      return;
    }

    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await updateMyProfile({ name: name.trim(), phone: phone.trim() }, token);
      setProfile(res.user);
      updateUser(res.user);
      setFeedback({ type: 'success', text: 'Administrator profile updated successfully.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to update profile.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <span className="page-eyebrow">
            <UserCircle2 size={13} />
            Account Settings
          </span>
          <h1 className="page-title">Admin Profile</h1>
          <p className="page-subtitle">View and update permitted administrator contact details.</p>
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Loading message="Loading administrator profile…" />
        </div>
      ) : (
        <div className="card card-padded" style={{ maxWidth: '620px' }}>
          {feedback.text && (
            <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`} role="status">
              {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="alert alert-info">
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Role:</strong> {profile?.role || 'admin'} &bull; <strong>Email:</strong>{' '}
              {profile?.email} (immutable)
            </div>
          </div>

          <form onSubmit={handleSave} noValidate>
            <div className="form-group">
              <label htmlFor="admin-name" className="form-label">
                Full Name
              </label>
              <input
                id="admin-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="admin-phone" className="form-label">
                Phone Number (10 digits)
              </label>
              <input
                id="admin-phone"
                type="text"
                className="form-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Profile'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
