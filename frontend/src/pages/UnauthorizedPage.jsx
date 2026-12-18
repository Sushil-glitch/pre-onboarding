import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth, getDashboardPath } from '../context/AuthContext';

export function UnauthorizedPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-6 text-center space-y-4">
        <div className="h-11 w-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-mono font-semibold text-rose-600">403 FORBIDDEN</p>
          <h1 className="text-lg font-semibold text-slate-900 mt-1">Unauthorized Access</h1>
          <p className="text-xs text-slate-500 mt-1">
            You do not have permission to view this page with your current role.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            onClick={() => navigate(user ? getDashboardPath(user.role) : '/')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {user ? 'Return to My Dashboard' : 'Back to Home'}
          </button>
        </div>
      </div>
    </div>
  );
}
