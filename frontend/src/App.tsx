import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './routes/ProtectedRoute';

// Public pages
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/public/ResetPasswordPage';
import { PrivacyPage } from './pages/public/PrivacyPage';

// Student pages
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { BusDetailPage } from './pages/student/BusDetailPage';
import { RoutesPage } from './pages/student/RoutesPage';
import { ProfilePage } from './pages/student/ProfilePage';
import { SettingsPage } from './pages/student/SettingsPage';

// Admin pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { BusManagementPage } from './pages/admin/BusManagementPage';
import { RouteManagementPage } from './pages/admin/RouteManagementPage';
import { CctvManagementPage } from './pages/admin/CctvManagementPage';
import { AiTestingPage } from './pages/admin/AiTestingPage';
import { AnalyticsPage } from './pages/admin/AnalyticsPage';
import { StudentManagementPage } from './pages/admin/StudentManagementPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />

      {/* Student Portal */}
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRole="STUDENT">
            <StudentDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/buses/:id"
        element={
          <ProtectedRoute>
            <BusDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/routes"
        element={
          <ProtectedRoute allowedRole="STUDENT">
            <RoutesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/profile"
        element={
          <ProtectedRoute allowedRole="STUDENT">
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/settings"
        element={
          <ProtectedRoute allowedRole="STUDENT">
            <SettingsPage />
          </ProtectedRoute>
        }
      />

      {/* Admin Portal */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/buses"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <BusManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/routes"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <RouteManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/cameras"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <CctvManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/ai-testing"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <AiTestingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/analytics"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/students"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <StudentManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/settings"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <AdminSettingsPage />
          </ProtectedRoute>
        }
      />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
