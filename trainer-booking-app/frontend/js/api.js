const API_BASE = '/api';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('token');
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }

  getUser() {
    const data = localStorage.getItem('user');
    return data ? JSON.parse(data) : null;
  }

  setUser(user) {
    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
    } else {
      localStorage.removeItem('user');
    }
  }

  async request(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: { ...headers, ...options.headers }
    });

    if (response.status === 401 || response.status === 403) {
      this.setToken(null);
      this.setUser(null);
      window.location.reload();
      throw new Error('Sessione scaduta');
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Errore del server');
    }

    return data;
  }

  // Auth
  async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.setToken(data.token);
    this.setUser(data.user);
    return data;
  }

  async register(userData) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
    this.setToken(data.token);
    this.setUser(data.user);
    return data;
  }

  logout() {
    this.setToken(null);
    this.setUser(null);
  }

  // Services
  getServices() { return this.request('/services'); }
  getAllServices() { return this.request('/services/all'); }
  createService(data) { return this.request('/services', { method: 'POST', body: JSON.stringify(data) }); }
  updateService(id, data) { return this.request(`/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  deleteService(id) { return this.request(`/services/${id}`, { method: 'DELETE' }); }

  // Bookings
  getBookings(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/bookings${qs ? '?' + qs : ''}`);
  }

  getAvailableSlots(date, serviceId, trainerId) {
    const params = new URLSearchParams({ date, service_id: serviceId });
    if (trainerId) params.append('trainer_id', trainerId);
    return this.request(`/bookings/available-slots?${params}`);
  }

  createBooking(data) {
    return this.request('/bookings', { method: 'POST', body: JSON.stringify(data) });
  }

  cancelBooking(id) {
    return this.request(`/bookings/${id}/cancel`, { method: 'PUT' });
  }

  completeBooking(id) {
    return this.request(`/bookings/${id}/complete`, { method: 'PUT' });
  }

  // Trainers
  getTrainers() { return this.request('/trainers'); }

  // Admin
  getStats() { return this.request('/admin/stats'); }
  getUsers() { return this.request('/admin/users'); }
  updateUserRole(id, role) { return this.request(`/admin/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }); }
  deleteUser(id) { return this.request(`/admin/users/${id}`, { method: 'DELETE' }); }
  getAdminTrainers() { return this.request('/admin/trainers'); }
  createTrainer(data) { return this.request('/admin/trainers', { method: 'POST', body: JSON.stringify(data) }); }
  updateTrainerAvailability(id, availability) {
    return this.request(`/admin/trainers/${id}/availability`, {
      method: 'PUT',
      body: JSON.stringify({ availability })
    });
  }
}

const api = new ApiClient();
