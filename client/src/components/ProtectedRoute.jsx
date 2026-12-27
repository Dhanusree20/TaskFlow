import { Navigate, useLocation } from 'react-router-dom';
import { Layers, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3 px-4">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#6366F1] text-white shadow-sm">
          <Layers className="h-5 w-5" />
        </span>
        <div className="flex items-center gap-2 text-sm font-medium text-[#64748B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
          Verifying your session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
