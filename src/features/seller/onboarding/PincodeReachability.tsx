import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Skeleton from '@mui/material/Skeleton';

import { Label } from '@/components/label';
import { Iconify } from '@/components/iconify';

import { usePincodeReachability } from './locations';

// ----------------------------------------------------------------------

/**
 * Whether a parcel can actually get to this pincode, and by whom.
 *
 * Shown at the point a seller commits to an address, because the answer
 * decides whether anything they list can ever be collected. Both carriers are
 * named rather than summarised: Delhivery and India Post serve different parts
 * of the country, and a seller whose village only has a post office needs to
 * know that is enough rather than reading one "not serviceable" and giving up.
 *
 * A lookup that failed is reported as unknown, not as a refusal. Blocking
 * somebody's registration because a third-party directory timed out would be
 * our fault dressed up as theirs.
 */
export const PincodeReachabilityNote = ({ pincode }: { pincode: string }) => {
  const complete = /^\d{6}$/.test(pincode);
  const { data, isLoading, isError } = usePincodeReachability(pincode, complete);

  if (!complete) return null;
  if (isLoading) return <Skeleton height={64} sx={{ borderRadius: 1 }} />;
  if (isError || !data) return null;

  const { delhivery, indiaPost, carriers, cluster, deliverable } = data;
  const nothingKnown = !delhivery.serviceable && !indiaPost.checked;

  return (
    <Alert
      severity={deliverable ? (nothingKnown ? 'info' : 'success') : 'warning'}
      icon={<Iconify icon={deliverable ? 'solar:box-bold' : 'solar:danger-triangle-bold'} />}
    >
      <AlertTitle sx={{ mb: 0.5 }}>
        {nothingKnown
          ? `Could not check ${pincode} just now`
          : deliverable
            ? `We can collect from ${pincode}`
            : `No carrier serves ${pincode}`}
      </AlertTitle>

      <Stack spacing={0.75}>
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
          <Label
            variant="soft"
            color={delhivery.serviceable ? 'success' : 'error'}
            startIcon={
              <Iconify
                icon={delhivery.serviceable ? 'eva:checkmark-circle-2-fill' : 'eva:close-circle-fill'}
              />
            }
          >
            Delhivery{delhivery.serviceable && delhivery.pickup ? ' · pickup' : ''}
          </Label>
          <Label
            variant="soft"
            color={!indiaPost.checked ? 'default' : indiaPost.reachable ? 'success' : 'error'}
            startIcon={
              <Iconify
                icon={
                  !indiaPost.checked
                    ? 'eva:question-mark-circle-fill'
                    : indiaPost.reachable
                      ? 'eva:checkmark-circle-2-fill'
                      : 'eva:close-circle-fill'
                }
              />
            }
          >
            India Post
            {indiaPost.reachable && indiaPost.officeCount > 0
              ? ` · ${indiaPost.officeCount} office${indiaPost.officeCount === 1 ? '' : 's'}`
              : ''}
          </Label>
          {carriers.some((c) => c.cod) && (
            <Label variant="soft" color="info">
              Cash on delivery available
            </Label>
          )}
        </Stack>

        {indiaPost.deliveryOffices.length > 0 && (
          <Box sx={{ typography: 'caption', color: 'text.secondary' }}>
            Delivering post office{indiaPost.deliveryOffices.length === 1 ? '' : 's'}:{' '}
            {indiaPost.deliveryOffices.slice(0, 3).join(', ')}
            {indiaPost.deliveryOffices.length > 3
              ? ` and ${indiaPost.deliveryOffices.length - 3} more`
              : ''}
          </Box>
        )}

        {cluster ? (
          <Box sx={{ typography: 'caption', color: 'text.secondary' }}>
            This pincode belongs to the <strong>{cluster.name}</strong> cluster —{' '}
            {cluster.district}, {cluster.state}.
          </Box>
        ) : (
          <Box sx={{ typography: 'caption', color: 'warning.darker' }}>
            No cluster covers this pincode yet, so there is no local admin or pickup hub for it.
          </Box>
        )}

        {!deliverable && indiaPost.reason && (
          <Box sx={{ typography: 'caption', color: 'text.secondary' }}>{indiaPost.reason}</Box>
        )}
      </Stack>
    </Alert>
  );
};
