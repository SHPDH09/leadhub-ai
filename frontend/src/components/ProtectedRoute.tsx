import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function ProtectedRoute({ roles }: { roles?: string[] }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl">🌾</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
}

export function PublicRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl">🌾</div>
      </div>
    );
  }

  if (user) {
    if (['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return <Navigate to="/admin" replace />;
    if (user.role === 'FARMER_MITRA') return <Navigate to="/mitra" replace />;
    if (user.role === 'FPO_ADMIN') return <Navigate to="/fpo" replace />;
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
}
