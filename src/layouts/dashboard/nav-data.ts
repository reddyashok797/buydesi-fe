import { createElement } from 'react';

import type { NavSectionProps } from 'src/components/nav-section';

import { Label } from '@/components/label';

import {
  navSections,
  isItemVisible,
  isHiddenInSupportSession,
} from '@/components/layout/nav-config';
import { badgeForPath, type WorkCounts } from '@/features/dashboard/work-counts';
import type { UserRole } from '@/types/api';

// ----------------------------------------------------------------------

/**
 * Adapts the back-office role-based nav (`navSections`, lucide icons) into the
 * Minimal `nav-section` data shape, filtered to the current user's role.
 */
export function buildNavData(
  role: UserRole | undefined,
  inSupportSession = false,
  /** Outstanding work, for the badge beside an item. Omit for no badges. */
  counts?: WorkCounts,
): NavSectionProps['data'] {
  if (!role) return [];

  return navSections
    .map((section) => ({
      subheader: section.label,
      items: section.items
        .filter((item) => isItemVisible(item, role))
        .filter((item) => !inSupportSession || !isHiddenInSupportSession(item.path))
        .map((item) => {
          const badge = badgeForPath(item.path, counts);
          return {
            title: item.label,
            path: item.path,
            icon: createElement(item.icon, { size: 22, strokeWidth: 1.75 }),
            // `info` is the template's badge slot. A count of nothing shows no
            // badge at all — a menu full of zeroes says nothing.
            ...(badge !== null
              ? { info: createElement(NavBadge, { count: badge }) }
              : {}),
          };
        }),
    }))
    .filter((section) => section.items.length > 0);
}

// ----------------------------------------------------------------------

/** The pill itself, kept here so nav-config stays free of presentation. */
function NavBadge({ count }: { count: number }) {
  return createElement(
    Label,
    { variant: 'filled', color: 'error' },
    count > 99 ? '99+' : String(count),
  );
}
