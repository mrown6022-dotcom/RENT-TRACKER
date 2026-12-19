import { useQuery } from '@tanstack/react-query';
import * as authApi from '../auth/authApi';
import { useAuth } from '../auth/useAuth';

/** Pending device-request count, polled while the owner is signed in. */
export function usePendingRequestsCount(): number {
  const { status } = useAuth();
  const query = useQuery({
    queryKey: ['device-requests', 'count'],
    queryFn: async () => (await authApi.getPendingRequestsCount()).count,
    enabled: status === 'authenticated',
    refetchInterval: 30_000,
  });
  return query.data ?? 0;
}
