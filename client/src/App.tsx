import { Settings2 } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthenticatedApp, GuestOnly, RequireAuth } from './components/auth/AuthRoutes'
import { AuthProvider } from './context/AuthProvider'
import { AppointmentsPage } from './pages/AppointmentsPage'
import { LoginPage } from './pages/LoginPage'
import { OverviewPage } from './pages/OverviewPage'
import { PatientsPage } from './pages/PatientsPage'
import { QueueManagementPage } from './pages/QueueManagementPage'
import { RegistrationPage } from './pages/RegistrationPage'
import { DoctorsPage } from './pages/DoctorsPage'
import { SectionPage } from './pages/SectionPage'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<GuestOnly />}>
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegistrationPage />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route element={<AuthenticatedApp />}>
              <Route index element={<OverviewPage />} />
              <Route path="appointments" element={<AppointmentsPage />} />
              <Route path="queue" element={<QueueManagementPage />} />
              <Route path="patients" element={<PatientsPage />} />
              <Route path="doctors" element={<DoctorsPage />} />
              <Route path="settings" element={<SectionPage title="Settings" icon={Settings2} />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
