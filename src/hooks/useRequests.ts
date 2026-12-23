import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/providers/AuthProvider';
import { getMyRequests, getPendingRequests, getRequestDetails } from '@/services/donationService';

// All keys start with 'requests', so one invalidation refreshes every screen.
export const usePendingRequests = () =>
  useQuery({ queryKey: ['requests', 'pending'], queryFn: getPendingRequests });

export const useMyRequests = () => {
  const userId = useAuth().session?.user.id;
  return useQuery({
    queryKey: ['requests', 'mine', userId],
    queryFn: () => getMyRequests(userId!),
    enabled: !!userId,
  });
};

export const useRequestDetails = (id: string) =>
  useQuery({ queryKey: ['requests', 'details', id], queryFn: () => getRequestDetails(id) });
