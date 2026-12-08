import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarPlus,
  LogIn,
  LogOut,
  Menu,
  Stethoscope,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, token, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [];
  if (token) {
    if (role === 'doctor') {
      navItems.push({ to: '/doctor', label: 'Doctor Panel', icon: Stethoscope });
    }
    navItems.push({ to: '/book', label: 'Book Appointment', icon: CalendarPlus });
    navItems.push({ to: '/my-appointments', label: 'My Appointments', icon: CalendarCheck });
  }

  const displayName = user?.name || user?.email || 'Account';
  const avatarInitial = displayName.charAt(0).toUpperCase();

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/', { replace: true });
  }

  const brandDestination = token ? (role === 'doctor' ? '/doctor' : '/my-appointments') : '/';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link
          to={brandDestination}
          className="brand-logo"
          onClick={() => setMobileOpen(false)}
        >
          <span className="brand-mark" aria-hidden="true">
            <Stethoscope size={19} />
          </span>
          <span>MediSlot</span>
        </Link>

        {navItems.length > 0 && (
          <nav className="nav-center" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`nav-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}

        <div className="nav-right">
          {token ? (
            <>
              <div className="user-pill">
                <span className="user-avatar" aria-hidden="true">
                  {avatarInitial}
                </span>
                <div className="user-meta">
                  <span className="user-name">{displayName}</span>
                  <span className="user-role">{role || 'patient'}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleLogout}
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <Link
              to="/"
              className={`btn btn-sm ${location.pathname === '/' ? 'btn-primary' : 'btn-outline'}`}
            >
              <LogIn size={15} />
              <span>Login</span>
            </Link>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="mobile-dropdown">
          {navItems.length > 0 && (
            <nav className="mobile-dropdown-links" aria-label="Mobile navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`nav-link ${isActive ? 'active' : ''}`}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Icon size={16} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="mobile-dropdown-footer">
            {token ? (
              <>
                <div className="user-pill">
                  <span className="user-avatar" aria-hidden="true">
                    {avatarInitial}
                  </span>
                  <div className="user-meta">
                    <span className="user-name">{displayName}</span>
                    <span className="user-role">{role || 'patient'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleLogout}
                >
                  <LogOut size={15} />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <Link
                to="/"
                className="btn btn-primary btn-sm"
                onClick={() => setMobileOpen(false)}
              >
                <LogIn size={15} />
                <span>Login</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
