import { client } from '../../lib/api/client';
import type { ApiSuccess } from '../../types/api';
import type { DashboardData } from '../../types/dashboard';
import type { UpcomingIncrease } from '../../types/rental';

export async function getDashboard(year?: number): Promise<DashboardData> {
  const res = await client.get<ApiSuccess<DashboardData>>('/dashboard', {
    params: year ? { year: String(year) } : {},
  });
  return res.data.data;
}

export async function getUpcomingIncreases(limit = 5): Promise<UpcomingIncrease[]> {
  const res = await client.get<ApiSuccess<UpcomingIncrease[]>>('/dashboard/upcoming-increases', {
    params: { limit },
  });
  return res.data.data;
}
