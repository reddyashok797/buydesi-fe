import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';

// ----------------------------------------------------------------------

/**
 * What is still waiting on the signed-in user, for the badges beside the menu.
 *
 * The backend decides which queues apply to the role, so this does not need to
 * know whether it is talking to a seller or the super tier — every key is
 * present and zero where it does not apply.
 */
export interface WorkCounts {
  notifications: number;
  newOrders: number;
  unresolvedTickets: number;
  productsPendingReview: number;
  sellersPendingApproval: number;
  pendingPayouts: number;
  reviewsToModerate: number;
  lowStock: number;
}

export const workCountKeys = {
  all: ['work-counts'] as const,
};

export const useWorkCounts = (enabled = true) =>
  useQuery({
    queryKey: workCountKeys.all,
    queryFn: () => api.get<WorkCounts>('/notifications/work-counts'),
    enabled,
    // A badge that is a minute stale is fine; one that refetches on every
    // navigation is a request per click for a number nobody is watching.
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

/**
 * Which count belongs beside which menu item.
 *
 * Kept on this side on purpose: the API returns what is outstanding, and the
 * routes it lands next to are the front-end's business. A path with no entry
 * gets no badge.
 */
const BADGE_FOR_PATH: Record<string, keyof WorkCounts> = {
  // Seller
  '/seller/orders': 'newOrders',
  '/seller/support': 'unresolvedTickets',
  '/seller/products': 'lowStock',
  // Promoter
  '/promoter/support': 'unresolvedTickets',
  // Admin tiers
  '/admin/sellers': 'sellersPendingApproval',
  '/admin/products': 'productsPendingReview',
  '/admin/support': 'unresolvedTickets',
  '/admin/payouts': 'pendingPayouts',
  '/admin/reviews': 'reviewsToModerate',
  '/admin/stock-monitor': 'lowStock',
};

/**
 * The number to show beside a path, or null for no badge.
 *
 * Zero is deliberately no badge rather than a "0": a badge is there to say
 * something needs doing, and a nav full of zeroes is just noise.
 */
export const badgeForPath = (
  path: string,
  counts: WorkCounts | undefined,
): number | null => {
  if (!counts) return null;
  const key = BADGE_FOR_PATH[path];
  if (!key) return null;
  const value = counts[key];
  return value > 0 ? value : null;
};
