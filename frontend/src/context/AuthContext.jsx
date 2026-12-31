import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function getDashboardPath(roleOrUser, departmentCode) {
  const role = typeof roleOrUser === 'object' ? roleOrUser?.role : roleOrUser;
  const deptCode = typeof roleOrUser === 'object' ? roleOrUser?.department?.code : departmentCode;

  switch (role) {
    case 'SUPER_ADMIN':
      return '/super-admin/dashboard';
    case 'HR':
      return '/hr/dashboard';
    case 'TRAINER_MANAGER':
      return '/trainer/dashboard';
    case 'TRAINEE':
      if (deptCode === 'TECHNOLOGY') return '/tech/dashboard';
      if (deptCode === 'BUSINESS_ANALYST') return '/ba-practice';
      if (deptCode === 'DATA_ANALYST') return '/da-practice';
      if (deptCode === 'BUSINESS_OPERATIONS') return '/biz-ops';
      return '/trainee/dashboard';
    default:
      return '/';
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('refresh_token');
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    const onUnauth = () => setUser(null);
    window.addEventListener('auth:unauthorized', onUnauth);
    return () => window.removeEventListener('auth:unauthorized', onUnauth);
  }, [loadUser]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('auth_token', res.data.token);
    if (res.data.refreshToken) {
      localStorage.setItem('refresh_token', res.data.refreshToken);
    }
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem('refresh_token');
      await api.post('/auth/logout', refreshToken ? { refreshToken } : {});
    } catch {
      // ignore
    }
    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser: loadUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
