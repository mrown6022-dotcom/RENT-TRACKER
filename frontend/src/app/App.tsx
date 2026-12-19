import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FullPageLoader } from '../features/auth/FullPageLoader';
import { PublicOnly } from '../features/auth/PublicOnly';
import { RequireAuth } from '../features/auth/RequireAuth';
import { AppLayout } from '../layouts/AppLayout';
import { navItems } from '../layouts/navigation';

const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
);
const DevicesPage = lazy(() =>
  import('../pages/DevicesPage').then((module) => ({ default: module.DevicesPage })),
);
const UnitsPage = lazy(() =>
  import('../pages/UnitsPage').then((module) => ({ default: module.UnitsPage })),
);
const TenantsPage = lazy(() =>
  import('../pages/TenantsPage').then((module) => ({ default: module.TenantsPage })),
);
const RentPage = lazy(() =>
  import('../pages/RentPage').then((module) => ({ default: module.RentPage })),
);
const PaymentsPage = lazy(() =>
  import('../pages/PaymentsPage').then((module) => ({ default: module.PaymentsPage })),
);
const SettingsPage = lazy(() =>
  import('../pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
);
const SetupPage = lazy(() =>
  import('../pages/SetupPage').then((module) => ({ default: module.SetupPage })),
);
const LoginPage = lazy(() =>
  import('../pages/LoginPage').then((module) => ({ default: module.LoginPage })),
);
const RecoverPage = lazy(() =>
  import('../pages/RecoverPage').then((module) => ({ default: module.RecoverPage })),
);
const DevicePendingPage = lazy(() =>
  import('../pages/DevicePendingPage').then((module) => ({ default: module.DevicePendingPage })),
);
const RentIncreasesPage = lazy(() =>
  import('../pages/RentIncreasesPage').then((module) => ({ default: module.RentIncreasesPage })),
);
const NotificationsPage = lazy(() =>
  import('../pages/NotificationsPage').then((module) => ({ default: module.NotificationsPage })),
);
const ExpensesPage = lazy(() =>
  import('../pages/ExpensesPage').then((module) => ({ default: module.ExpensesPage })),
);
const ReportsPage = lazy(() =>
  import('../pages/ReportsPage').then((module) => ({ default: module.ReportsPage })),
);
const PlaceholderPage = lazy(() =>
  import('../pages/PlaceholderPage').then((module) => ({ default: module.PlaceholderPage })),
);
const NotFoundPage = lazy(() =>
  import('../pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
);

const implementedPaths = new Set([
  '/dashboard',
  '/units',
  '/tenants',
  '/rent',
  '/payments',
  '/devices',
  '/settings',
  '/rent-increases',
  '/notifications',
  '/expenses',
  '/reports',
]);
const placeholderItems = navItems.filter((item) => !implementedPaths.has(item.path));

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<FullPageLoader />}>
        <Routes>
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/recover" element={<RecoverPage />} />

          <Route element={<PublicOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/device-pending" element={<DevicePendingPage />} />
          </Route>

          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/units" element={<UnitsPage />} />
              <Route path="/tenants" element={<TenantsPage />} />
              <Route path="/rent" element={<RentPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/devices" element={<DevicesPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/rent-increases" element={<RentIncreasesPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/expenses" element={<ExpensesPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              {placeholderItems.map((item) => (
                <Route key={item.path} path={item.path} element={<PlaceholderPage />} />
              ))}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
