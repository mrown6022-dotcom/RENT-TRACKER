import {
  Bell,
  Building2,
  CalendarDays,
  ChartColumn,
  LayoutDashboard,
  Receipt,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  /** PRD phase in which the real module is delivered. */
  phase: number;
  /** Shown in the mobile bottom navigation. */
  mobile?: boolean;
}

export const navItems: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, phase: 1, mobile: true },
  { label: 'Rental units', path: '/units', icon: Building2, phase: 3 },
  { label: 'Tenants', path: '/tenants', icon: Users, phase: 3, mobile: true },
  { label: 'Monthly rent', path: '/rent', icon: CalendarDays, phase: 4 },
  { label: 'Payments', path: '/payments', icon: Wallet, phase: 4, mobile: true },
  { label: 'Rent increases', path: '/rent-increases', icon: TrendingUp, phase: 6 },
  { label: 'Expenses', path: '/expenses', icon: Receipt, phase: 7 },
  { label: 'Reports', path: '/reports', icon: ChartColumn, phase: 7, mobile: true },
  { label: 'Notifications', path: '/notifications', icon: Bell, phase: 6 },
  { label: 'Devices & access', path: '/devices', icon: ShieldCheck, phase: 2 },
  { label: 'Settings', path: '/settings', icon: Settings, phase: 2 },
];
