import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type DashboardPeriod = 'today' | 'week' | 'month' | 'all';

export interface DashboardOverview {
  period: DashboardPeriod;
  range: { from: string; to: string };
  sellers: { total: number; pendingApproval: number; approved: number };
  /** Catalogue queue — products submitted and not yet reviewed. */
  products: { pendingReview: number };
  buyers: number;
  orders: { total: number; placed: number; cancelled: number; revenueInr: number };
  /**
   * The money, separated out. `orders.revenueInr` is the gross value of orders
   * placed — it counts escrowed money, the delivery fee and the sellers' own
   * takings, so it is not what BuyDesi earned.
   */
  finance: {
    orderValueInr: number;
    revenueOnHoldInr: number;
    sellerSettlementsInr: number;
    commissionRevenueInr: number;
    refundedInr: number;
  };
  payouts: { pending: number; paid: number };
  support: { open: number; escalated: number };
  grievances: number;
  escrow: { held: number; released: number };
  scope: { clusterId: string | null };
}

export const dashboardKeys = {
  overview: (clusterId?: string, period?: DashboardPeriod) =>
    ['dashboard', 'overview', clusterId ?? 'self', period ?? 'today'] as const,
};

export const useDashboardOverview = (clusterId?: string, period?: DashboardPeriod) =>
  useQuery({
    queryKey: dashboardKeys.overview(clusterId, period),
    queryFn: () => {
      const params = new URLSearchParams();
      if (clusterId) params.set('clusterId', clusterId);
      if (period) params.set('period', period);
      const qs = params.toString();
      return api.get<DashboardOverview>(`/admin/dashboard${qs ? `?${qs}` : ''}`);
    },
    staleTime: 30_000,
  });
