import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { env } from '../../lib/env';

interface HealthData {
  status: string;
  uptime: number;
  timestamp: string;
}

/** Lightweight API reachability check used by the header status pill. */
export function useHealth() {
  return useQuery({
    queryKey: ['system', 'health'],
    queryFn: async (): Promise<HealthData> => {
      const res = await axios.get<{ success: true; data: HealthData }>(
        `${env.VITE_API_BASE_URL}/health`,
        { timeout: 4_000 },
      );
      return res.data.data;
    },
    refetchInterval: 30_000,
    retry: false,
    staleTime: 15_000,
  });
}
