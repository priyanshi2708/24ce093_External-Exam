const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status = 0, data = null, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.isNetworkError = isNetworkError;
  }
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function request(endpoint, { method = 'GET', body, token, headers = {} } = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const requestHeaders = { ...headers };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to connect to the MediSlot API server. Please ensure the backend is running.',
      0,
      null,
      true
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    const text = await response.text();
    data = text ? { message: text } : null;
  }

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error ||
      (Array.isArray(data?.errors) && data.errors[0]?.msg) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data, false);
  }

  return data;
}

// Auth & Shared Profile
export function loginUser(credentials) {
  return request('/api/v1/auth/login', {
    method: 'POST',
    body: credentials,
  });
}

export function fetchMyProfile(token) {
  return request('/api/v1/auth/me', { method: 'GET', token });
}

export function updateMyProfile(payload, token) {
  return request('/api/v1/auth/me', { method: 'PATCH', body: payload, token });
}

// Public & Patient Endpoints
export function fetchDoctors(token) {
  return request('/api/v1/doctors', {
    method: 'GET',
    token,
  });
}

export function fetchDoctorBookedSlots(doctorId, date, token) {
  return request(`/api/v1/doctors/${encodeURIComponent(doctorId)}/booked-slots${buildQuery({ date })}`, {
    method: 'GET',
    token,
  });
}

export function createAppointment(appointmentData, token) {
  return request('/api/v1/appointments', {
    method: 'POST',
    body: appointmentData,
    token,
  });
}

export function fetchMyAppointments(token) {
  return request('/api/v1/appointments/my', {
    method: 'GET',
    token,
  });
}

export function cancelAppointment(appointmentId, token) {
  return request(`/api/v1/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
    method: 'PATCH',
    token,
  });
}

export function updateAppointmentStatus(appointmentId, status, token) {
  return request(`/api/v1/appointments/${encodeURIComponent(appointmentId)}/status`, {
    method: 'PATCH',
    body: { status },
    token,
  });
}

// Admin Workspace Endpoints
export function fetchAdminOverview(token) {
  return request('/api/v1/admin/overview', { method: 'GET', token });
}

export function fetchAdminAppointments(params, token) {
  return request(`/api/v1/admin/appointments${buildQuery(params)}`, { method: 'GET', token });
}

export function fetchAdminDoctors(params, token) {
  return request(`/api/v1/admin/doctors${buildQuery(params)}`, { method: 'GET', token });
}

export function createAdminDoctor(payload, token) {
  return request('/api/v1/admin/doctors', { method: 'POST', body: payload, token });
}

export function updateAdminDoctor(doctorId, payload, token) {
  return request(`/api/v1/admin/doctors/${encodeURIComponent(doctorId)}`, {
    method: 'PUT',
    body: payload,
    token,
  });
}

export function fetchAdminDoctorSchedule(doctorId, token) {
  return request(`/api/v1/admin/doctors/${encodeURIComponent(doctorId)}/schedule`, {
    method: 'GET',
    token,
  });
}

export function updateAdminDoctorSchedule(doctorId, payload, token) {
  return request(`/api/v1/admin/doctors/${encodeURIComponent(doctorId)}/schedule`, {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function fetchAdminPatients(params, token) {
  return request(`/api/v1/admin/patients${buildQuery(params)}`, { method: 'GET', token });
}

export function fetchAdminPatientDetail(patientId, token) {
  return request(`/api/v1/admin/patients/${encodeURIComponent(patientId)}`, {
    method: 'GET',
    token,
  });
}

export function updateAdminPatient(patientId, payload, token) {
  return request(`/api/v1/admin/patients/${encodeURIComponent(patientId)}`, {
    method: 'PATCH',
    body: payload,
    token,
  });
}

// Doctor Workspace Endpoints
export function fetchDoctorDashboard(token) {
  return request('/api/v1/doctor/dashboard', { method: 'GET', token });
}

export function fetchDoctorAppointments(params, token) {
  return request(`/api/v1/doctor/appointments${buildQuery(params)}`, { method: 'GET', token });
}

export function fetchDoctorSchedule(date, token) {
  return request(`/api/v1/doctor/schedule${buildQuery({ date })}`, { method: 'GET', token });
}

export function updateDoctorAvailability(payload, token) {
  return request('/api/v1/doctor/availability', { method: 'PATCH', body: payload, token });
}

export function fetchDoctorProfile(token) {
  return request('/api/v1/doctor/profile', { method: 'GET', token });
}

export function updateDoctorProfile(payload, token) {
  return request('/api/v1/doctor/profile', { method: 'PATCH', body: payload, token });
}

export { API_BASE_URL };
