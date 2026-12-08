import { useQueryClient } from '@tanstack/react-query'
import { authApi } from './lib/api'
import { useEffect, useState, lazy, Suspense } from 'react'
import { canVisit, homePath } from './lib/permissions'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import useAuthStore from './stores/authStore'
import AdminLayout from './layouts/AdminLayout'

// Pages
const SystemDashboard=lazy(()=>import('./pages/SystemDashboard'))
const FollowUpsPage=lazy(()=>import('./pages/FollowUpsPage'))
const SessionTransfer = lazy(() => import('./portals/SessionTransfer'))
const Portal = lazy(() => import('./portals/Portal'))
const RolesPermissionsPage = lazy(() => import('./pages/RolesPermissionsPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const AppointmentsPage = lazy(() => import('./pages/AppointmentsPage'))
const PatientsPage = lazy(() => import('./pages/PatientsPage'))
const MedicalRecordsPage = lazy(() => import('./pages/MedicalRecordsPage'))
const InvoicesPage = lazy(() => import('./pages/InvoicesPage'))
const StaffPage = lazy(() => import('./pages/StaffPage'))
const ServicesPage = lazy(() => import('./pages/ServicesPage'))
const SchedulesPage = lazy(() => import('./pages/SchedulesPage'))
const MedicinesPage = lazy(() => import('./pages/MedicinesPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))

function PermissionSync(){
 const cache=useQueryClient(),user=useAuthStore(s=>s.user)
 useEffect(()=>{
  if(!user?.rbac_enabled)return
  let active=true,busy=false
  const refresh=async()=>{if(busy)return;busy=true;try{
   const {data}=await authApi.getMe()
   if(active){const previous=useAuthStore.getState().user;if(previous?.authorization_version!==data.data.authorization_version){cache.clear();useAuthStore.getState().updateUser(data.data)}}
  }catch(error){if(active&&[401,403].includes(error.response?.status)){cache.clear();localStorage.removeItem('accessToken');localStorage.removeItem('refreshToken');useAuthStore.setState({user:null,isAuthenticated:false,accessToken:null,refreshToken:null})}}finally{busy=false}}
  const interval=setInterval(refresh,15000)
  window.addEventListener('focus',refresh);window.addEventListener('dentcare:permissions-changed',refresh)
  return()=>{active=false;clearInterval(interval);window.removeEventListener('focus',refresh);window.removeEventListener('dentcare:permissions-changed',refresh)}
 },[user?.id,user?.rbac_enabled,cache])
 return null
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, user } = useAuthStore()
  const location = useLocation()
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  if (!canVisit(user, location.pathname)) return <Navigate to={homePath(user)} replace />
  return <AdminLayout>{children}</AdminLayout>
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, user } = useAuthStore()
  if (isAuthenticated) {
    return <Navigate to={homePath(user)} replace />
  }
  return children
}

export default function App() {
  const [ready, setReady] = useState(location.pathname==='/auth/continue')
  useEffect(() => {
    if(location.pathname==='/auth/continue')return
    if (localStorage.getItem('accessToken')) useAuthStore.getState().fetchMe().finally(() => setReady(true))
    else { useAuthStore.setState({ user: null, isAuthenticated: false }); Promise.resolve().then(() => setReady(true)) }
  }, [])
  if (!ready) return <div className="loading-overlay">Đang xác thực...</div>
  return (
    <><PermissionSync/><Suspense fallback={<div className="loading-overlay">Đang tải...</div>}><Routes>
      <Route path="/system" element={<ProtectedRoute><SystemDashboard/></ProtectedRoute>}/><Route path="/follow-ups" element={<ProtectedRoute><FollowUpsPage/></ProtectedRoute>}/><Route path="/roles" element={<ProtectedRoute><RolesPermissionsPage/></ProtectedRoute>}/>
      <Route path="/access-denied" element={<ProtectedRoute><div className="card card-body"><h2>Chưa có quyền truy cập chức năng này</h2><p>Vui lòng liên hệ Admin để được cấp quyền phù hợp.</p></div></ProtectedRoute>}/>
      <Route path="/doctor/*" element={<Portal kind="doctor"/>}/>
      <Route path="/cashier/*" element={<Portal kind="cashier"/>}/>
      <Route path="/auth/continue" element={<SessionTransfer/>}/>
      <Route path="/customer-redirect" element={<CustomerRedirect/>}/>
      {/* Public routes */}
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />

      {/* Protected Admin routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Navigate to="/dashboard" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/appointments"
        element={
          <ProtectedRoute>
            <AppointmentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/patients"
        element={
          <ProtectedRoute>
            <PatientsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/medical-records"
        element={
          <ProtectedRoute>
            <MedicalRecordsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/invoices"
        element={
          <ProtectedRoute>
            <InvoicesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff"
        element={
          <ProtectedRoute>
            <StaffPage key="staff" accountType="staff" />
          </ProtectedRoute>
        }
      />
      <Route path="/customer-accounts" element={<ProtectedRoute><StaffPage key="customers" accountType="customer"/></ProtectedRoute>}/>
      <Route
        path="/services"
        element={
          <ProtectedRoute>
            <ServicesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/schedules"
        element={
          <ProtectedRoute>
            <SchedulesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute>
            <ReportsPage />
          </ProtectedRoute>
        }
      />

      <Route path="/medicines" element={<ProtectedRoute><MedicinesPage /></ProtectedRoute>} />
      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes></Suspense></>
  )
}

function CustomerRedirect(){const {isAuthenticated}=useAuthStore();return isAuthenticated?<SessionTransfer outgoing/>:<Navigate to="/login" replace/>}
