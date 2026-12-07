import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Card from '@mui/material/Card';
import Tabs from '@mui/material/Tabs';
import Grid from '@mui/material/Unstable_Grid2';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import InputAdornment from '@mui/material/InputAdornment';
import LoadingButton from '@mui/lab/LoadingButton';

import { useTabs } from '@/hooks/use-tabs';

import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { validateEmail, validateMobile } from '@/lib/validation';
import { ApiError, type SafeUser } from '@/types/api';
import { toast } from '@/components/snackbar';
import { Iconify } from '@/components/iconify';
import { PhoneInput } from '@/components/phone-input';
import { PageHeader } from '@/components/ui/PageHeader';
import { LoadingScreen } from '@/components/loading-screen';

import { useSellerMe } from './api';
import { AccountAvatarCard } from './AccountAvatarCard';
import { AccountChangePassword } from '@/components/account/AccountChangePassword';

// ----------------------------------------------------------------------

const TABS = [
  { value: 'general', label: 'General', icon: <Iconify icon="solar:user-id-bold" width={24} /> },
  { value: 'security', label: 'Security', icon: <Iconify icon="ic:round-vpn-key" width={24} /> },
];

const LANG_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'ta', label: 'Tamil' },
  { value: 'te', label: 'Telugu' },
  { value: 'kn', label: 'Kannada' },
  { value: 'ml', label: 'Malayalam' },
  { value: 'mr', label: 'Marathi' },
  { value: 'bn', label: 'Bengali' },
  { value: 'gu', label: 'Gujarati' },
  { value: 'pa', label: 'Punjabi' },
];

// ----------------------------------------------------------------------

type ContactChannel = 'email' | 'mobile';

interface ContactChangePayload {
  channel: ContactChannel;
  email?: string;
  mobile?: string;
}

const CHANNEL_META: Record<
  ContactChannel,
  { label: string; emptyHint: string; newLabel: string }
> = {
  email: {
    label: 'Email address',
    emptyHint: 'No email added yet. Add and verify an email address.',
    newLabel: 'New email address',
  },
  mobile: {
    label: 'Mobile number',
    emptyHint: 'No mobile added yet. Add and verify a mobile number.',
    newLabel: 'New mobile number',
  },
};

export const ProfilePage = () => {
  const tabs = useTabs('general');
  const { applyUser } = useAuth();

  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['users', 'me'], queryFn: () => api.get<SafeUser>('/users/me') });
  const seller = useSellerMe();

  const update = useMutation({
    mutationFn: (patch: { name?: string; preferredLanguage?: string; zone?: string }) =>
      api.put<SafeUser>('/users/me', patch),
    onSuccess: (updated) => {
      qc.setQueryData(['users', 'me'], updated);
      qc.invalidateQueries({ queryKey: ['users', 'me'] });
      applyUser(updated);
    },
  });

  const [name, setName] = useState('');
  const [language, setLanguage] = useState('en');
  const [zone, setZone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [contactChannel, setContactChannel] = useState<ContactChannel | null>(null);

  useEffect(() => {
    if (!me.data) return;
    setName(me.data.name);
    setLanguage(me.data.preferredLanguage);
    setZone(me.data.zone ?? '');
  }, [me.data]);

  const submit = async () => {
    setError(null);
    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    try {
      await update.mutateAsync({
        name: name.trim(),
        preferredLanguage: language,
        zone: zone.trim() || undefined,
      });
      toast.success('Profile updated');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    }
  };

  if (me.isLoading) return <LoadingScreen sx={{ py: 20 }} />;
  if (!me.data) return null;

  return (
    <>
      <PageHeader
        title="Profile"
        description="Your details and how you sign in. Storefront and bank details live on the Storefront page."
      />

      <Tabs value={tabs.value} onChange={tabs.onChange} sx={{ mt: 3, mb: { xs: 3, md: 5 } }}>
        {TABS.map((tab) => (
          <Tab key={tab.value} value={tab.value} label={tab.label} icon={tab.icon} />
        ))}
      </Tabs>

      {tabs.value === 'general' && (
        <Grid container spacing={3}>
          <Grid xs={12} md={4}>
            <AccountAvatarCard
              sellerId={seller.data?.id}
              photoUrl={seller.data?.storefront?.profilePhoto}
              name={me.data.name}
            />
          </Grid>

          <Grid xs={12} md={8}>
            <Card sx={{ p: 3 }}>
              <Box
                rowGap={3}
                columnGap={2}
                display="grid"
                gridTemplateColumns={{ xs: 'repeat(1, 1fr)', sm: 'repeat(2, 1fr)' }}
              >
                <TextField
                  label="Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />

                {(['email', 'mobile'] as const).map((channel) => {
                  const currentValue = channel === 'email' ? me.data.email : me.data.mobile;
                  const verifiedAt =
                    channel === 'email' ? me.data.emailVerifiedAt : me.data.mobileVerifiedAt;
                  const meta = CHANNEL_META[channel];
                  const helperText = currentValue
                    ? verifiedAt
                      ? 'Verified'
                      : 'Unverified'
                    : meta.emptyHint;

                  return (
                    <TextField
                      key={channel}
                      label={meta.label}
                      value={currentValue ?? ''}
                      placeholder="Not set"
                      helperText={helperText}
                      onClick={!currentValue ? () => setContactChannel(channel) : undefined}
                      InputLabelProps={{ shrink: true }}
                      InputProps={{
                        readOnly: true,
                        endAdornment: (
                          <InputAdornment position="end">
                            <Button
                              size="small"
                              variant="text"
                              onClick={(e) => {
                                e.stopPropagation();
                                setContactChannel(channel);
                              }}
                            >
                              {currentValue ? 'Change' : 'Add'}
                            </Button>
                          </InputAdornment>
                        ),
                      }}
                    />
                  );
                })}

                <TextField
                  select
                  label="Preferred language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                >
                  {LANG_OPTIONS.map((l) => (
                    <MenuItem key={l.value} value={l.value}>
                      {l.label}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  label="Zone"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  placeholder="e.g. South"
                  helperText="Optional — the region you operate in"
                  InputLabelProps={{ shrink: true }}
                />
              </Box>

              {error && (
                <Alert severity="error" sx={{ mt: 3 }}>
                  {error}
                </Alert>
              )}

              <Stack spacing={3} alignItems="flex-end" sx={{ mt: 3 }}>
                <LoadingButton variant="contained" loading={update.isPending} onClick={submit}>
                  Save changes
                </LoadingButton>
              </Stack>
            </Card>
          </Grid>
        </Grid>
      )}

      {tabs.value === 'security' && <AccountChangePassword />}

      {contactChannel && (
        <ContactChangeDialog
          channel={contactChannel}
          hasExisting={Boolean(contactChannel === 'email' ? me.data.email : me.data.mobile)}
          onClose={() => setContactChannel(null)}
          onSuccess={(updated) => {
            qc.setQueryData(['users', 'me'], updated);
            qc.invalidateQueries({ queryKey: ['users', 'me'] });
            applyUser(updated);
            setContactChannel(null);
          }}
        />
      )}
    </>
  );
};

// ----------------------------------------------------------------------

interface ContactChangeDialogProps {
  channel: ContactChannel;
  hasExisting: boolean;
  onClose: () => void;
  onSuccess: (user: SafeUser) => void;
}

/** Two-step OTP verification for adding or changing a sign-in email/mobile. */
function ContactChangeDialog({
  channel,
  hasExisting,
  onClose,
  onSuccess,
}: ContactChangeDialogProps) {
  const [value, setValue] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestCode = useMutation({
    mutationFn: (input: ContactChangePayload) =>
      api.post<{ sentAt: string; expiresAt: string; cooldownSeconds: number }>(
        '/users/me/contact/request-code',
        input,
      ),
  });

  const confirmChange = useMutation({
    mutationFn: (input: ContactChangePayload & { code: string }) =>
      api.put<SafeUser>('/users/me/contact', input),
  });

  const busy = requestCode.isPending || confirmChange.isPending;

  const payload = (): ContactChangePayload =>
    channel === 'email'
      ? { channel: 'email', email: value.trim().toLowerCase() }
      : { channel: 'mobile', mobile: value.trim() };

  const sendCode = async () => {
    setError(null);
    const invalid =
      channel === 'email' ? validateEmail(value, true) : validateMobile(value, true);
    if (invalid) {
      setError(invalid);
      return;
    }
    try {
      await requestCode.mutateAsync(payload());
      setSent(true);
      toast.success(`Verification code sent to ${value.trim()}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send verification code.');
    }
  };

  const confirm = async () => {
    setError(null);
    try {
      const updated = await confirmChange.mutateAsync({ ...payload(), code: code.trim() });
      toast.success(`${CHANNEL_META[channel].label} updated`);
      onSuccess(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify that code.');
    }
  };

  return (
    <Dialog open onClose={() => !busy && onClose()} fullWidth maxWidth="xs">
      <DialogTitle>
        {hasExisting ? 'Change' : 'Add'} {CHANNEL_META[channel].label.toLowerCase()}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {sent
              ? `Enter the verification code sent to ${value.trim()}.`
              : 'We will send a verification code to confirm this address before saving it.'}
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          {channel === 'email' ? (
            <TextField
              fullWidth
              autoFocus
              type="email"
              label={CHANNEL_META.email.newLabel}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              disabled={sent || busy}
              InputLabelProps={{ shrink: true }}
            />
          ) : (
            <PhoneInput
              fullWidth
              country="IN"
              label={CHANNEL_META.mobile.newLabel}
              value={value}
              onChange={(v) => setValue((v ?? '') as string)}
              disabled={sent || busy}
            />
          )}

          {sent && (
            <TextField
              fullWidth
              autoFocus
              label="Verification code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              inputProps={{ inputMode: 'numeric', maxLength: 8 }}
              disabled={busy}
              InputLabelProps={{ shrink: true }}
              helperText="Didn't receive it? Cancel and try again in a moment."
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" variant="outlined" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        {sent ? (
          <LoadingButton
            variant="contained"
            loading={confirmChange.isPending}
            disabled={code.trim().length < 4}
            onClick={confirm}
          >
            Verify &amp; save
          </LoadingButton>
        ) : (
          <LoadingButton
            variant="contained"
            loading={requestCode.isPending}
            disabled={!value.trim()}
            onClick={sendCode}
          >
            Send code
          </LoadingButton>
        )}
      </DialogActions>
    </Dialog>
  );
}
