import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { getDashboardPathForRole } from './lib/rules';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminSetupPage } from './pages/AdminSetupPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { AlertsPage } from './pages/AlertsPage';
import { CitizenDashboard } from './pages/CitizenDashboard';
import { FamilySafetyPage } from './pages/FamilySafetyPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MapPage } from './pages/MapPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OfficialDashboard } from './pages/OfficialDashboard';
import { PreparednessPage } from './pages/PreparednessPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ReportsPage } from './pages/ReportsPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ResponderDashboard } from './pages/ResponderDashboard';
import { SheltersPage } from './pages/SheltersPage';
import { SmsCampaignsPage } from './pages/SmsCampaignsPage';
import { SosPage } from './pages/SosPage';
import type { UserRole } from './types/domain';

const AuthLoadingScreen: React.FC = () => {
  const { t } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
      {t.sessionVerifying}
    </div>
  );
};

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, initializing } = useAuth();
  if (initializing) return <AuthLoadingScreen />;
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const RequireRole: React.FC<{ roles: UserRole[]; children: React.ReactNode }> = ({
  roles,
  children,
}) => {
  const { user, initializing } = useAuth();
  if (initializing) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) {
    return <Navigate to={getDashboardPathForRole(user.role)} replace />;
  }
  return <>{children}</>;
};

const RoleIndexRedirect: React.FC = () => {
  const { user, initializing } = useAuth();
  if (initializing) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getDashboardPathForRole(user.role)} replace />;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/admin-setup" element={<AdminSetupPage />} />

          <Route
            path="/app"
            element={
              <RequireAuth>
                <AppLayout />
              </RequireAuth>
            }
          >
            <Route index element={<RoleIndexRedirect />} />

            {/* Citizen Routes */}
            <Route
              path="citizen"
              element={
                <RequireRole roles={['citizen']}>
                  <CitizenDashboard />
                </RequireRole>
              }
            />
            <Route
              path="sos"
              element={
                <RequireRole roles={['citizen']}>
                  <SosPage />
                </RequireRole>
              }
            />
            <Route
              path="family"
              element={
                <RequireRole roles={['citizen']}>
                  <FamilySafetyPage />
                </RequireRole>
              }
            />

            {/* Emergency Responder Routes */}
            <Route
              path="responder"
              element={
                <RequireRole roles={['emergency_responder']}>
                  <ResponderDashboard />
                </RequireRole>
              }
            />
            <Route
              path="responder/incidents"
              element={
                <RequireRole roles={['emergency_responder']}>
                  <ResponderDashboard />
                </RequireRole>
              }
            />
            <Route
              path="responder/history"
              element={
                <RequireRole roles={['emergency_responder']}>
                  <ResponderDashboard historyOnly />
                </RequireRole>
              }
            />

            {/* Government Official Routes */}
            <Route
              path="official"
              element={
                <RequireRole roles={['government_official']}>
                  <OfficialDashboard mode="overview" />
                </RequireRole>
              }
            />
            <Route
              path="official/alerts"
              element={
                <RequireRole roles={['government_official']}>
                  <AlertsPage officialMode />
                </RequireRole>
              }
            />
            <Route
              path="official/incidents"
              element={
                <RequireRole roles={['government_official']}>
                  <OfficialDashboard mode="incidents" />
                </RequireRole>
              }
            />
            <Route
              path="official/responders"
              element={
                <RequireRole roles={['government_official']}>
                  <OfficialDashboard mode="responders" />
                </RequireRole>
              }
            />
            <Route
              path="official/sms"
              element={
                <RequireRole roles={['government_official']}>
                  <SmsCampaignsPage />
                </RequireRole>
              }
            />
            <Route
              path="official/analytics"
              element={
                <RequireRole roles={['government_official']}>
                  <OfficialDashboard mode="analytics" />
                </RequireRole>
              }
            />

            {/* System Administrator Routes */}
            <Route
              path="admin"
              element={
                <RequireRole roles={['system_administrator']}>
                  <AdminDashboard mode="overview" />
                </RequireRole>
              }
            />
            <Route
              path="admin/users"
              element={
                <RequireRole roles={['system_administrator']}>
                  <AdminDashboard mode="users" />
                </RequireRole>
              }
            />
            <Route
              path="admin/roles"
              element={
                <RequireRole roles={['system_administrator']}>
                  <AdminDashboard mode="roles" />
                </RequireRole>
              }
            />
            <Route
              path="admin/config"
              element={
                <RequireRole roles={['system_administrator']}>
                  <AdminDashboard mode="config" />
                </RequireRole>
              }
            />
            <Route
              path="admin/integrations"
              element={
                <RequireRole roles={['system_administrator']}>
                  <AdminDashboard mode="integrations" />
                </RequireRole>
              }
            />
            <Route
              path="admin/audit-logs"
              element={
                <RequireRole roles={['system_administrator']}>
                  <AdminDashboard mode="audit" />
                </RequireRole>
              }
            />
            <Route
              path="admin/health"
              element={
                <RequireRole roles={['system_administrator']}>
                  <AdminDashboard mode="health" />
                </RequireRole>
              }
            />

            {/* Shared Operational Modules */}
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="map" element={<MapPage />} />
            <Route path="shelters" element={<SheltersPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="preparedness" element={<PreparednessPage />} />
            <Route path="assistant" element={<AiAssistantPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
