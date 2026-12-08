import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authApi } from '../lib/api'
import { homePath } from '../lib/permissions'

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true })
        try {
          const { data } = await authApi.login({ email, password })
          const { user, accessToken, refreshToken } = data.data
          if (homePath(user) === '/login') {
            set({ isLoading: false });
            return { success: false, message: 'Tài khoản không có quyền truy cập trang quản trị' }
          }

          localStorage.setItem('accessToken', accessToken)
          localStorage.setItem('refreshToken', refreshToken)

          set({
            user,
            accessToken,
            refreshToken,
            isAuthenticated: true,
            isLoading: false,
          })
          return { success: true }
        } catch (error) {
          set({ isLoading: false })
          const message = error.response?.data?.message || 'Đăng nhập thất bại'
          return { success: false, message }
        }
      },

      logout: async () => {
        try {
          await authApi.logout()
        } catch {}
        localStorage.removeItem('accessToken')
        localStorage.removeItem('refreshToken')
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false })
      },

      fetchMe: async () => {
        try {
          const { data } = await authApi.getMe()
          if (homePath(data.data) === '/login') throw new Error('No admin access')
          set({ user: data.data, isAuthenticated: true })
        } catch {
          ['accessToken','refreshToken'].forEach(key => localStorage.removeItem(key))
          set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false })
        }
      },

      updateUser: (updates) => set((state) => ({ user: { ...state.user, ...updates } })),

      can: (code,...roles) => {const user=get().user;return user?.rbac_enabled?user.roles.some(r=>r.name==='admin')||user.permissions?.includes(code):user?.roles?.some(r=>roles.includes(r.name))},
      hasRole: (...roles) => {
        const user = get().user
        if (!user?.roles) return false
        return user.roles.some((r) => roles.includes(r.name))
      },

      hasAnyRole: (...roles) => {
        const user = get().user
        if (!user?.roles) return false
        return user.roles.some((r) => roles.includes(r.name))
      },
    }),
    {
      name: 'dentcare-auth',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

export default useAuthStore
