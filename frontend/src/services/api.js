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

export function loginUser(credentials) {
  return request('/api/v1/auth/login', {
    method: 'POST',
    body: credentials,
  });
}

export function fetchDoctors(token) {
  return request('/api/v1/doctors', {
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

export { API_BASE_URL };
