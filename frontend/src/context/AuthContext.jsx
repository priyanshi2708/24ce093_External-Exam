import { createContext, useContext, useState } from 'react';
import { loginUser } from '../services/api';

const STORAGE_KEY = 'medislot_auth';

const EMPTY_AUTH = {
  user: null,
  token: null,
  role: null,
};

function sanitizeUser(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const { password, ...safeUser } = rawUser;
  return safeUser;
}

function loadStoredAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_AUTH;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.token !== 'string' || !parsed.token.trim()) {
      localStorage.removeItem(STORAGE_KEY);
      return EMPTY_AUTH;
    }

    const safeUser = sanitizeUser(parsed.user);
    const role = parsed.role || safeUser?.role || null;
    return {
      user: safeUser,
      token: parsed.token,
      role,
    };
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return EMPTY_AUTH;
  }
}

function extractAuthPayload(response) {
  const root =
    response?.data && typeof response.data === 'object' && !Array.isArray(response.data)
      ? response.data
      : response;

  const token = root?.token || root?.accessToken || response?.token || null;
  const rawUser = root?.user || (root?._id || root?.email ? root : null);
  const user = sanitizeUser(rawUser);
  const role = user?.role || root?.role || response?.role || null;

  return { user, token, role };
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadStoredAuth);

  async function login(email, password) {
    const response = await loginUser({ email, password });
    const nextAuth = extractAuthPayload(response);

    if (!nextAuth.token) {
      throw new Error('Authentication succeeded but no access token was returned by the server.');
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth));
    setAuth(nextAuth);
    return nextAuth;
  }

  function updateUser(nextUser) {
    setAuth((prev) => {
      if (!prev.token) return prev;
      const merged = sanitizeUser({ ...(prev.user || {}), ...(nextUser || {}) });
      const updated = {
        ...prev,
        user: merged,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY);
    setAuth(EMPTY_AUTH);
  }

  const value = {
    user: auth.user,
    token: auth.token,
    role: auth.role,
    login,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
