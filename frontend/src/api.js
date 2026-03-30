import axios from 'axios';

const API_BASE = 'http://localhost:8000/api';

class API {
  constructor() {
    this.token = localStorage.getItem('token');
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem('token', token);
  }

  getHeaders() {
    return this.token ? { Authorization: `Bearer ${this.token}` } : {};
  }

  async register(email, password, name) {
    const response = await axios.post(`${API_BASE}/auth/register`, {
      email, password, name
    });
    this.setToken(response.data.token);
    return response.data;
  }

  async login(email, password) {
    const response = await axios.post(`${API_BASE}/auth/login`, {
      email, password
    });
    this.setToken(response.data.token);
    return response.data;
  }

  async createProfile(profileData) {
    return axios.post(`${API_BASE}/profile`, profileData, {
      headers: this.getHeaders()
    });
  }

  async getProfile() {
    return axios.get(`${API_BASE}/profile`, {
      headers: this.getHeaders()
    });
  }

  async createSession(theme) {
    return axios.post(`${API_BASE}/sessions`, { theme }, {
      headers: this.getHeaders()
    });
  }

  async endSession(sessionId, duration, pomodoros) {
    return axios.put(`${API_BASE}/sessions/${sessionId}/end`, {
      duration_minutes: duration,
      pomodoros_completed: pomodoros
    }, {
      headers: this.getHeaders()
    });
  }

  async getStats() {
    return axios.get(`${API_BASE}/stats`, {
      headers: this.getHeaders()
    });
  }

  async createRoom(name, theme) {
    return axios.post(`${API_BASE}/rooms`, { name, theme }, {
      headers: this.getHeaders()
    });
  }

  async getRooms() {
    return axios.get(`${API_BASE}/rooms`, {
      headers: this.getHeaders()
    });
  }

  async sendMessage(roomId, message) {
    return axios.post(`${API_BASE}/rooms/${roomId}/messages`, 
      { message }, 
      { headers: this.getHeaders() }
    );
  }

  async getMessages(roomId) {
    return axios.get(`${API_BASE}/rooms/${roomId}/messages`, {
      headers: this.getHeaders()
    });
  }
}

export default new API();