import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Stethoscope,
  UserCircle2,
  Users,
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
      navItems.push({ to: '/doctor', label: 'Dashboard', icon: LayoutDashboard, exact: true });
      navItems.push({ to: '/doctor/appointments', label: 'My Appointments', icon: CalendarCheck });
      navItems.push({ to: '/doctor/schedule', label: 'Schedule', icon: CalendarClock });
      navItems.push({ to: '/doctor/profile', label: 'Profile', icon: UserCircle2 });
    } else if (role === 'admin') {
      navItems.push({ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true });
      navItems.push({ to: '/admin/appointments', label: 'Appointments', icon: CalendarCheck });
      navItems.push({ to: '/admin/doctors', label: 'Doctors', icon: Stethoscope });
      navItems.push({ to: '/admin/patients', label: 'Patients', icon: Users });
      navItems.push({ to: '/admin/schedules', label: 'Doctor Schedules', icon: CalendarClock });
      navItems.push({ to: '/admin/profile', label: 'Profile', icon: UserCircle2 });
    } else {
      navItems.push({ to: '/book', label: 'Book Appointment', icon: CalendarPlus });
      navItems.push({ to: '/my-appointments', label: 'My Appointments', icon: CalendarCheck });
    }
  }

  const displayName = user?.name || user?.email || 'Account';
  const avatarInitial = displayName.charAt(0).toUpperCase();

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/', { replace: true });
  }

  function isRouteActive(item) {
    if (item.exact) return location.pathname === item.to;
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  }

  const brandDestination = token
    ? role === 'doctor'
      ? '/doctor'
      : role === 'admin'
        ? '/admin'
        : '/my-appointments'
    : '/';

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
          <span className="brand-text-group">
            <span>MediSlot</span>
            <span className="brand-tagline">Clinic Portal</span>
          </span>
        </Link>

        {navItems.length > 0 && (
          <nav className="nav-center" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = isRouteActive(item);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`nav-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={15} />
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
                const isActive = isRouteActive(item);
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
