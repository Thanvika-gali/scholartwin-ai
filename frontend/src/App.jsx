import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import PublicOnlyRoute from './components/PublicOnlyRoute';
import AppLayout from './components/AppLayout';
import LandingPage from './pages/LandingPage';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const KnowledgeHubPage = lazy(() => import('./pages/KnowledgeHubPage'));
const DsaTrackerPage = lazy(() => import('./pages/DsaTrackerPage'));
const CareerHubPage = lazy(() => import('./pages/CareerHubPage'));
const LearningHubPage = lazy(() => import('./pages/LearningHubPage'));
const IntelligenceHubPage = lazy(() => import('./pages/IntelligenceHubPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const AiTwinPage = lazy(() => import('./pages/AiTwinPage'));

function RouteLoader() {
  return (
    <div className="min-h-screen bg-bg-page flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-brand-teal border-t-transparent animate-spin" />
        <p className="text-xs font-medium text-text-muted">Loading workspace...</p>
      </div>
    </div>
  );
}

function PublicLayout({ children }) {
  return (
    <div className="min-h-screen bg-bg-page text-text-primary flex flex-col font-sans transition-colors">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
            {/* Public Landing Page */}
            <Route
              path="/"
              element={
                <PublicLayout>
                  <LandingPage />
                </PublicLayout>
              }
            />

            {/* Public-only authentication routes */}
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <PublicLayout>
                    <LoginPage />
                  </PublicLayout>
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <PublicLayout>
                    <RegisterPage />
                  </PublicLayout>
                </PublicOnlyRoute>
              }
            />

            {/* Protected member workspace routes (with responsive Sidebar) */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <DashboardPage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/knowledge-hub"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <KnowledgeHubPage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dsa"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <DsaTrackerPage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/career"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <CareerHubPage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/learning"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <LearningHubPage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/intelligence"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <IntelligenceHubPage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-twin"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <AiTwinPage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <ProfilePage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />

            {/* Fallback route */}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
