import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Loading from './components/Loading';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import AdminAppointmentsPage from './pages/AdminAppointmentsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminDoctorsPage from './pages/AdminDoctorsPage';
import AdminPatientsPage from './pages/AdminPatientsPage';
import AdminProfilePage from './pages/AdminProfilePage';
import AdminSchedulesPage from './pages/AdminSchedulesPage';
import BookAppointmentPage from './pages/BookAppointmentPage';
import LoginPage from './pages/LoginPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';

const DoctorPanel = lazy(() => import('./pages/DoctorPanel'));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <NavBar />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<LoginPage />} />

              <Route
                path="/book"
                element={
                  <ProtectedRoute>
                    <BookAppointmentPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/my-appointments"
                element={
                  <ProtectedRoute>
                    <MyAppointmentsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/doctor/*"
                element={
                  <ProtectedRoute requiredRole="doctor">
                    <Suspense fallback={<Loading message="Loading doctor tools…" />}>
                      <DoctorPanel />
                    </Suspense>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin/appointments"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminAppointmentsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin/doctors"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminDoctorsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin/patients"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminPatientsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin/schedules"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminSchedulesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin/profile"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminProfilePage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
