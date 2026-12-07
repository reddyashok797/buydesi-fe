import { useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';

import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { UserRole, type SafeUser } from '@/types/api';
import { Label } from '@/components/label';
import { Iconify } from '@/components/iconify';
import { useCategoriesList } from '@/features/categories/api';
import type { SafeCategory } from '@/features/categories/types';
import type { SafeCluster } from '@/features/clusters/types';

// ----------------------------------------------------------------------

export type LiveScopedUser = SafeUser & { categories?: string[] };

const SCOPE_POLL_MS = 15_000;

/**
 * Resolves the signed-in admin's live cluster / category branch assignments
 * from `/users/me` instead of the stale sign-in token in `localStorage`.
 */
export function useAdminScope() {
  const { user, realUser, supportSession, applyUser } = useAuth();
  const qc = useQueryClient();

  const isClusterAdmin = user?.role === UserRole.CLUSTER_ADMIN;
  const isCategoryAdmin = user?.role === UserRole.CATEGORY_ADMIN;
  const isScoped = isClusterAdmin || isCategoryAdmin;

  const meQ = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => api.get<LiveScopedUser>('/users/me'),
    enabled: Boolean(user) && isScoped && !supportSession,
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    refetchInterval: isScoped && !supportSession ? SCOPE_POLL_MS : false,
  });

  const prevCatsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const live = meQ.data;
    if (!live || supportSession || !realUser || live.id !== realUser.id) return;
    const nextCatsKey = Array.isArray(live.categories) ? live.categories.join(',') : (live.category ?? '');
    const catsChanged = prevCatsKeyRef.current !== null && prevCatsKeyRef.current !== nextCatsKey;
    prevCatsKeyRef.current = nextCatsKey;

    if (
      catsChanged ||
      live.category !== realUser.category ||
      live.clusterId !== realUser.clusterId ||
      live.regionId !== realUser.regionId
    ) {
      applyUser(live);
      void qc.invalidateQueries({ queryKey: ['products'] });
      void qc.invalidateQueries({ queryKey: ['reviews'] });
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['categories'] });
    }
  }, [meQ.data, supportSession, realUser, applyUser, qc]);

  const categoriesQ = useCategoriesList();

  const clusterId = meQ.data ? meQ.data.clusterId : user?.clusterId;

  const assignedCategoryIds = useMemo<string[]>(() => {
    if (!isCategoryAdmin) return [];
    const live = meQ.data;
    if (live) {
      if (Array.isArray(live.categories)) {
        return live.categories.length > 0
          ? live.categories
          : live.category
            ? [live.category]
            : [];
      }
      return live.category ? [live.category] : [];
    }
    return user?.category ? [user.category] : [];
  }, [isCategoryAdmin, meQ.data, user?.category]);

  const assignedCategories = useMemo<SafeCategory[]>(() => {
    const list = categoriesQ.data ?? [];
    if (assignedCategoryIds.length === 0) return [];
    const byId = new Map(list.map((c) => [c.id, c]));
    return assignedCategoryIds.map((id) => byId.get(id)).filter((c): c is SafeCategory => Boolean(c));
  }, [categoriesQ.data, assignedCategoryIds]);

  const branchCategories = useMemo<SafeCategory[]>(() => {
    const list = categoriesQ.data ?? [];
    if (assignedCategoryIds.length === 0) return [];
    const byId = new Map(list.map((c) => [c.id, c]));
    const byParent = new Map<string | null, SafeCategory[]>();
    for (const c of list) {
      const arr = byParent.get(c.parentId) ?? [];
      arr.push(c);
      byParent.set(c.parentId, arr);
    }
    const out: SafeCategory[] = [];
    const seen = new Set<string>();
    const queue = [...assignedCategoryIds];
    while (queue.length) {
      const id = queue.shift()!;
      if (seen.has(id)) continue;
      seen.add(id);
      const self = byId.get(id);
      if (self) out.push(self);
      for (const child of byParent.get(id) ?? []) queue.push(child.id);
    }
    return out;
  }, [categoriesQ.data, assignedCategoryIds]);

  const branchCategoryIds = useMemo(
    () => branchCategories.map((c) => c.id),
    [branchCategories],
  );

  return {
    isClusterAdmin,
    isCategoryAdmin,
    clusterId,
    assignedCategoryIds,
    assignedCategories,
    branchCategories,
    branchCategoryIds,
    allCategories: categoriesQ.data ?? [],
    isScopeLoading: meQ.isLoading || categoriesQ.isLoading,
  };
}

// ----------------------------------------------------------------------

type BannerProps = {
  icon: string;
  scopeLabel: string;
  name: string;
  chips?: string[];
  note: string;
};

const Banner = ({ icon, scopeLabel, name, chips, note }: BannerProps) => (
  <Alert
    severity="info"
    variant="outlined"
    icon={<Iconify icon={icon} width={22} />}
    sx={{ alignItems: 'center' }}
  >
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1}
      alignItems={{ xs: 'flex-start', sm: 'center' }}
      sx={{ width: 1 }}
    >
      <Box component="span" sx={{ color: 'text.secondary' }}>
        {scopeLabel}
      </Box>
      <Box component="span" sx={{ typography: 'subtitle2' }}>
        {name}
      </Box>

      {chips?.map((chip) => (
        <Label key={chip} variant="soft">
          {chip}
        </Label>
      ))}

      <Box
        component="span"
        sx={{ typography: 'caption', color: 'text.disabled', ml: { sm: 'auto' } }}
      >
        {note}
      </Box>
    </Stack>
  </Alert>
);

/**
 * Tells a cluster- or category-scoped admin exactly which scope their pages
 * are filtered to, reading live assignments so reassignments reflect without
 * re-login. Renders nothing for super-tier admins, who see everything.
 */
export const ScopedAdminBanner = () => {
  const {
    isClusterAdmin,
    isCategoryAdmin,
    clusterId,
    assignedCategoryIds,
    assignedCategories,
    isScopeLoading,
  } = useAdminScope();

  const clusterQ = useQuery({
    queryKey: ['cluster', clusterId ?? 'none'],
    queryFn: () => api.get<SafeCluster>(`/clusters/${clusterId}`),
    enabled: isClusterAdmin && Boolean(clusterId),
  });

  if (isClusterAdmin) {
    return (
      <Banner
        icon="solar:map-point-bold"
        scopeLabel="Cluster:"
        name={clusterQ.data?.name ?? (clusterId ? '…' : 'Unassigned')}
        chips={clusterQ.data ? [clusterQ.data.state, clusterQ.data.district] : undefined}
        note="Lists on this page are filtered to your cluster."
      />
    );
  }

  if (isCategoryAdmin) {
    const names = assignedCategories.map((c) => c.name).join(', ');
    const chips = assignedCategories.map((c) => c.slug);
    const label =
      names || (assignedCategoryIds.length > 0 || isScopeLoading ? '…' : 'Unassigned');

    return (
      <Banner
        icon="solar:folder-with-files-bold"
        scopeLabel="Category:"
        name={label}
        chips={chips.length > 0 ? chips : undefined}
        note="Lists on this page are filtered to your category branch."
      />
    );
  }

  return null;
};
