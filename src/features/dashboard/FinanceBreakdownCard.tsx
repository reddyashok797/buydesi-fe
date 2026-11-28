import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Skeleton from '@mui/material/Skeleton';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import CardContent from '@mui/material/CardContent';

import { Iconify } from '@/components/iconify';
import { formatInr } from '@/lib/format';

import type { DashboardOverview } from './api';

// ----------------------------------------------------------------------

type Finance = DashboardOverview['finance'];

interface Row {
  key: keyof Finance;
  label: string;
  hint: string;
  icon: string;
  color: string;
}

/**
 * Five figures that were previously one.
 *
 * The dashboard showed the gross value of placed orders under the word
 * "revenue", which counts money still inside the return window, the courier's
 * delivery fee and the sellers' own takings — none of which BuyDesi earns.
 * These are deliberately on separate clocks: an order is placed, its money
 * sits in escrow, and the commission is only realised when a payout clears.
 */
const ROWS: Row[] = [
  {
    key: 'orderValueInr',
    label: 'Order value',
    hint: 'Gross value of orders placed — not earnings',
    icon: 'solar:cart-large-4-bold-duotone',
    color: 'info.main',
  },
  {
    key: 'revenueOnHoldInr',
    label: 'Revenue on hold',
    hint: 'Captured, still inside the return window',
    icon: 'solar:lock-password-bold-duotone',
    color: 'warning.main',
  },
  {
    key: 'sellerSettlementsInr',
    label: 'Seller settlements',
    hint: 'Actually paid out to sellers',
    icon: 'solar:hand-money-bold-duotone',
    color: 'secondary.main',
  },
  {
    key: 'commissionRevenueInr',
    label: 'BuyDesi commission revenue',
    hint: 'Commission and platform fees realised',
    icon: 'solar:wallet-money-bold-duotone',
    color: 'success.main',
  },
  {
    key: 'refundedInr',
    label: 'Refunded / returned',
    hint: 'Given back to buyers',
    icon: 'solar:arrow-left-down-bold-duotone',
    color: 'error.main',
  },
];

interface Props {
  finance?: Finance;
  /** e.g. "this month" — the window the figures cover. */
  periodLabel: string;
  loading?: boolean;
}

export const FinanceBreakdownCard = ({ finance, periodLabel, loading }: Props) => (
  <Card>
    <CardHeader
      title="Financial breakdown"
      subheader={`Where the money sits ${periodLabel}. Order value is not revenue — settlements and commission are measured when a payout clears.`}
    />
    <CardContent>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        divider={
          <Divider flexItem orientation="vertical" sx={{ borderStyle: 'dashed' }} />
        }
        spacing={3}
      >
        {ROWS.map((row) => (
          <Stack key={row.key} spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Iconify width={22} icon={row.icon} sx={{ color: row.color, flexShrink: 0 }} />
              <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>
                {row.label}
              </Typography>
            </Stack>

            {loading ? (
              <Skeleton width={110} height={32} />
            ) : (
              <Box sx={{ typography: 'h5' }}>{formatInr(finance?.[row.key] ?? 0)}</Box>
            )}

            <Typography variant="caption" sx={{ color: 'text.disabled' }}>
              {row.hint}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </CardContent>
  </Card>
);
