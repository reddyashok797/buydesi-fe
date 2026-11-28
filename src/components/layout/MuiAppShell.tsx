import { Outlet } from 'react-router-dom';

import { DashboardLayout, DashboardContent } from '@/layouts/dashboard';
import { buildNavData } from '@/layouts/dashboard/nav-data';
import { useAuth } from '@/lib/auth';
import { useWorkCounts } from '@/features/dashboard/work-counts';

/**
 * Material (Minimal UI) dashboard shell. Wraps every authenticated route with
 * the MUI sidebar + header, feeding it role-filtered navigation. The
 * DashboardContent container supplies the Minimal page gutters + max-width.
 */
export const MuiAppShell = () => {
  const { user, supportSession } = useAuth();
  // Badge counts for the menu. Failure is silent by design — a number beside
  // "Orders" is not worth breaking the shell over.
  const { data: counts } = useWorkCounts(Boolean(user));
  const navData = buildNavData(user?.role, Boolean(supportSession), counts);

  return (
    <DashboardLayout data={{ nav: navData }}>
      <DashboardContent maxWidth="xl">
        <Outlet />
      </DashboardContent>
    </DashboardLayout>
  );
};
