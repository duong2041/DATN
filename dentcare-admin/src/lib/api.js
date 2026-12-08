import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// ===== Request Interceptor =====
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// ===== Response Interceptor (auto refresh token) =====
let isRefreshing = false
let refreshQueue = []

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if(error.response?.status===403 && error.config?.url!=='/auth/me')window.dispatchEvent(new Event('dentcare:permissions-changed'))
    const originalRequest = error.config

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && originalRequest.url !== '/auth/login') {
      const code = error.response?.data?.code

      if (code === 'TOKEN_EXPIRED') {
        originalRequest._retry = true
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            refreshQueue.push({ resolve, reject })
          }).then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            return api(originalRequest)
          })
        }

        originalRequest._retry = true
        isRefreshing = true

        try {
          const refreshToken = localStorage.getItem('refreshToken')
          const { data } = await axios.post(`${API_BASE_URL}/auth/refresh-token`, { refreshToken }, { timeout: 15000 })
          const newAccessToken = data.data.accessToken
          const newRefreshToken = data.data.refreshToken

          localStorage.setItem('accessToken', newAccessToken)
          localStorage.setItem('refreshToken', newRefreshToken)

          refreshQueue.forEach((p) => p.resolve(newAccessToken))
          refreshQueue = []

          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
          return api(originalRequest)
        } catch (refreshError) {
          refreshQueue.forEach((p) => p.reject(refreshError))
          refreshQueue = []
          ['accessToken', 'refreshToken', 'dentcare-auth'].forEach((key) => localStorage.removeItem(key))
          window.location.href = '/login'
          return Promise.reject(refreshError)
        } finally {
          isRefreshing = false
        }
      }

      // Invalid token (not expired)
      ['accessToken', 'refreshToken', 'dentcare-auth'].forEach((key) => localStorage.removeItem(key))
      window.location.href = '/login'
    }

    return Promise.reject(error)
  }
)

// ===== Auth APIs =====
export const authApi = {
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout', { refreshToken: localStorage.getItem('refreshToken') }),
  getMe: () => api.get('/auth/me'),
  changePassword: (data) => api.put('/auth/change-password', data),
}

// ===== Dashboard/Reports APIs =====
export const reportApi = {
  getDashboard: () => api.get('/reports/dashboard'),
  getRevenue: (params) => api.get('/reports/revenue', { params }),
  getAppointmentStats: (params) => api.get('/reports/appointments', { params }),
  getTopDoctors: (params) => api.get('/reports/top-doctors', { params }),
}

// ===== Users APIs =====
export const userApi = {
  getAll: (params) => api.get('/users', { params }),
  getById: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  getDoctors: (params) => api.get('/users/doctors', { params }),
}

// ===== Patients APIs =====
export const patientApi = {
  getAll: (params) => api.get('/patients', { params }),
  getById: (id) => api.get(`/patients/${id}`),
  create: (data) => api.post('/patients', data),
  update: (id, data) => api.put(`/patients/${id}`, data),
}

// ===== Appointments APIs =====
export const appointmentApi = {
  getAll: (params) => api.get('/appointments', { params }),
  getById: (id) => api.get(`/appointments/${id}`),
  getToday: () => api.get('/appointments/today'),
  getAvailableSlots: (params) => api.get('/appointments/available-slots', { params }),
  create: (data) => api.post('/appointments', data),
  updateStatus: (id, data) => api.put(`/appointments/${id}/status`, data),
}

// ===== Medical Records APIs =====
export const medicalApi = {
  getAll: (params) => api.get('/medical-records', { params }),
  getByPatient: (patientId) => api.get(`/medical-records/patient/${patientId}`),
  getById: (id) => api.get(`/medical-records/${id}`),
  create: (data) => api.post('/medical-records', data),
  update: (id, data) => api.put(`/medical-records/${id}`, data),
}

// ===== Invoices APIs =====
export const invoiceApi = {
  getAll: (params) => api.get('/invoices', { params }),
  getById: (id) => api.get(`/invoices/${id}`),
  create: (data) => api.post('/invoices', data),
  processPayment: (id, data) => api.put(`/invoices/${id}/payment`, data),
}

// ===== Catalog APIs =====
export const catalogApi = {
  getServices: (params) => api.get('/services', { params }),
  createService: (data) => api.post('/services', data),
  updateService: (id, data) => api.put(`/services/${id}`, data),
  deleteService: (id) => api.delete(`/services/${id}`),

  getSpecializations: () => api.get('/specializations'),
  updateSpecialization: (id, data) => api.put('/specializations/' + id, data),
  createSpecialization: (data) => api.post('/specializations', data),

  getSchedules: (params) => api.get('/schedules', { params }),
  createScheduleRange: (data) => api.post('/schedules/bulk', data),
  createSchedule: (data) => api.post('/schedules', data),
  deleteSchedule: (id) => api.delete(`/schedules/${id}`),
  updateSchedule: (id, data) => api.put(`/schedules/${id}`, data),

  getMedicines: (params) => api.get('/medicines', { params }),
  createMedicine: (data) => api.post('/medicines', data),
  updateMedicine: (id, data) => api.put(`/medicines/${id}`, data),
}

export default api

export const notificationApi = {
  getAll: params => api.get('/notifications', { params }),
  markRead: id => api.patch('/notifications/' + id + '/read'),
  markAllRead: () => api.patch('/notifications/read-all'),
}
