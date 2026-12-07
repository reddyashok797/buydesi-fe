import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';

// ----------------------------------------------------------------------

/**
 * Where a seller may actually be, and how to reach them there.
 *
 * All three of these come from the platform's own clusters rather than a list
 * of Indian states, because the cluster a seller belongs to is resolved from
 * their pincode. A free-text pincode box meant a seller could pick Tamil Nadu
 * and Erode and then type a Bengaluru pincode, which put their whole profile
 * in the Bengaluru cluster — wrong admin, wrong support queue, wrong pickup
 * hub. Offering only the pincodes that belong to a cluster in the district
 * they chose makes that mismatch impossible to type.
 */

export interface ServiceableLocations {
  states: Array<{ state: string; districts: string[] }>;
}

export interface ClusterPinCode {
  pincode: string;
  clusterId: string;
  clusterName: string;
  state: string;
  district: string;
}

/** What the two carriers say about one pincode. */
export interface PincodeReachability {
  pincode: string;
  deliverable: boolean;
  delhivery: {
    serviceable: boolean;
    cod: boolean;
    prepaid: boolean;
    pickup: boolean;
    district: string | null;
  };
  indiaPost: {
    reachable: boolean;
    deliveryOffices: string[];
    officeCount: number;
    district: string | null;
    state: string | null;
    checked: boolean;
    reason: string | null;
  };
  cluster: { id: string; name: string; state: string; district: string } | null;
  carriers: Array<{ name: string; cod: boolean; prepaid: boolean }>;
}

export const locationKeys = {
  locations: ['serviceable-locations'] as const,
  pincodes: (state?: string, district?: string) =>
    ['cluster-pincodes', state ?? '', district ?? ''] as const,
  reachability: (pincode: string) => ['pincode-reachability', pincode] as const,
};

export const useServiceableLocations = () =>
  useQuery({
    queryKey: locationKeys.locations,
    queryFn: () => api.get<ServiceableLocations>('/clusters/public/locations'),
    // Clusters change when an admin opens a new one, not between clicks.
    staleTime: 10 * 60_000,
  });

export const useClusterPinCodes = (state?: string, district?: string) =>
  useQuery({
    queryKey: locationKeys.pincodes(state, district),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (state) qs.set('state', state);
      if (district) qs.set('district', district);
      return api.get<{ items: ClusterPinCode[] }>(
        `/clusters/public/pincodes?${qs.toString()}`,
      );
    },
    enabled: Boolean(state),
    staleTime: 10 * 60_000,
  });

/**
 * Whether Delhivery and India Post can reach a pincode.
 *
 * Only asked for a complete pincode — six digits is the whole input, so there
 * is nothing to gain from querying the partial ones on the way there.
 */
export const usePincodeReachability = (pincode: string, enabled = true) =>
  useQuery({
    queryKey: locationKeys.reachability(pincode),
    queryFn: () => api.get<PincodeReachability>(`/delivery/reachability/${pincode}`),
    enabled: enabled && /^\d{6}$/.test(pincode),
    staleTime: 10 * 60_000,
    retry: false,
  });
