import { Navigate, Outlet } from 'react-router-dom';
import { FullPageLoader } from './FullPageLoader';
import { useAuth } from './useAuth';

/** Protects every rental module: requires an authenticated owner on an approved device. */
export function RequireAuth() {
  const { status, setupRequired } = useAuth();

  if (status === 'loading') {
    return <FullPageLoader label="Checking your session..." />;
  }
  if (setupRequired) {
    return <Navigate to="/setup" replace />;
  }
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}
