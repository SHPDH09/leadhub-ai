import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ProtectedRoute, PublicRoute } from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import HomePage from './pages/HomePage';
import BenefitsPage from './pages/BenefitsPage';
import BenefitDetailPage from './pages/BenefitDetailPage';
import AlertsPage from './pages/AlertsPage';
import DocumentsPage from './pages/DocumentsPage';
import ProfilePage from './pages/ProfilePage';
import CardPage from './pages/CardPage';
import VerifyPage from './pages/VerifyPage';
import AdminPage from './pages/AdminPage';
import MitraPage from './pages/MitraPage';
import FpoPage from './pages/FpoPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <Routes>
            <Route element={<PublicRoute />}>
              <Route path="/login" element={<LoginPage />} />
            </Route>

            <Route path="/verify/:farmerId" element={<VerifyPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/benefits" element={<BenefitsPage />} />
              <Route path="/benefits/:id" element={<BenefitDetailPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/card" element={<CardPage />} />
            </Route>

            <Route element={<ProtectedRoute roles={['ADMIN', 'SUPER_ADMIN']} />}>
              <Route path="/admin" element={<AdminPage />} />
            </Route>

            <Route element={<ProtectedRoute roles={['FARMER_MITRA', 'ADMIN', 'SUPER_ADMIN']} />}>
              <Route path="/mitra" element={<MitraPage />} />
              <Route path="/mitra/register" element={<RegisterPage />} />
            </Route>

            <Route element={<ProtectedRoute roles={['FPO_ADMIN', 'ADMIN', 'SUPER_ADMIN']} />}>
              <Route path="/fpo" element={<FpoPage />} />
            </Route>

            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
