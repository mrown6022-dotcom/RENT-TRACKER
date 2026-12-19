import { Navigate, Outlet } from 'react-router-dom';
import { FullPageLoader } from './FullPageLoader';
import { useAuth } from './useAuth';

/** Login / pending-approval routes: redirect authenticated owners into the app. */
export function PublicOnly() {
  const { status, setupRequired } = useAuth();

  if (status === 'loading') {
    return <FullPageLoader label="Checking your session..." />;
  }
  if (setupRequired) {
    return <Navigate to="/setup" replace />;
  }
  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />;
  }
  return <Outlet />;
}
