import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';

import { Iconify } from '@/components/iconify';
import { storefrontLink } from '@/lib/storefront-url';

// ----------------------------------------------------------------------

/**
 * The seller agreement, readable before it is accepted.
 *
 * A seller used to be asked to tick "I have read and agree to the Buy Desi
 * Seller Agreement" with nothing on the page to read, which is not consent to
 * anything. This is the same document the storefront publishes at
 * /seller-agreement — that page stays the public copy, and the "full
 * agreement" link below goes to it, so a reader can always check this against
 * the published version.
 */
const EFFECTIVE_DATE = '24 August 2026';

const SECTIONS: Array<{ heading: string; body: string }> = [
  {
    heading: '6.1 Seller onboarding',
    body: 'Seller onboarding may require legal/business name, address, contact details, pickup address, bank/settlement details, tax details, KYC/verification documents and category-specific licences or registrations where applicable.',
  },
  {
    heading: '6.2 Product responsibility',
    body: 'The seller is responsible for lawful sourcing, authenticity where claimed, quality, quantity, pricing, packaging, labelling, invoices, expiry information, licences and fulfilment.',
  },
  {
    heading: '6.3 Order fulfilment',
    body: 'The seller must accept/process valid orders according to agreed processing timelines, keep stock information accurate and prepare shipments in suitable packaging.',
  },
  {
    heading: '6.4 Delivery selection',
    body: 'After receiving and preparing an order, the seller may select from delivery services shown as available by BuyDesi. The seller must provide accurate pickup information and hand over the correctly labelled parcel.',
  },
  {
    heading: '6.5 Customer data',
    body: 'Seller access to customer data is limited to legitimate order fulfilment, delivery, returns, support and other authorised purposes. Seller must protect customer information and must not use it for unrelated marketing or off-platform transactions without lawful authorisation.',
  },
  {
    heading: '6.6 Returns/refunds',
    body: 'Seller must cooperate with eligible return, replacement and refund processes and provide required evidence or responses within the prescribed time.',
  },
  {
    heading: '6.7 Seller conduct',
    body: 'Seller must not manipulate ratings, create fake orders, make false claims, sell prohibited products, misrepresent products, evade Platform charges or misuse customer information.',
  },
  {
    heading: '6.8 Suspension',
    body: 'BuyDesi may suspend listings or seller accounts for compliance, fraud, quality, fulfilment, customer complaints, payment issues or other legitimate reasons.',
  },
  {
    heading: '6.9 Agreement and SLA',
    body: 'Final seller service levels, fees, settlement cycle, penalties, return responsibility and dispute process should be attached as a commercial Seller SLA after legal and business approval.',
  },
];

/** The other documents the acceptance checkboxes commit a seller to. */
const RELATED = [
  { label: 'Settlement terms', path: '/settlement-terms' },
  { label: 'Shipping policy', path: '/shipping-policy' },
  { label: 'Refund policy', path: '/refund-policy' },
  { label: 'Privacy policy', path: '/privacy' },
];

interface Props {
  open: boolean;
  onClose: () => void;
  /**
   * Called when the reader accepts from inside the dialog, so the checkbox on
   * the form below is ticked by the same action that closes the document.
   */
  onAccept: () => void;
  /** Hide the accept button when the box is already ticked. */
  alreadyAccepted?: boolean;
}

export const SellerAgreementDialog = ({
  open,
  onClose,
  onAccept,
  alreadyAccepted = false,
}: Props) => (
  <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
    <DialogTitle sx={{ pr: 6 }}>
      Buy Desi Seller Agreement
      <Typography variant="body2" color="text.secondary">
        Effective {EFFECTIVE_DATE}
      </Typography>
      <IconButton
        onClick={onClose}
        aria-label="Close"
        sx={{ position: 'absolute', right: 12, top: 12 }}
      >
        <Iconify icon="solar:close-circle-bold" />
      </IconButton>
    </DialogTitle>

    <DialogContent dividers>
      <Stack spacing={2.5}>
        {SECTIONS.map((section) => (
          <div key={section.heading}>
            <Typography variant="subtitle2" gutterBottom>
              {section.heading}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {section.body}
            </Typography>
          </div>
        ))}

        <Divider />

        <div>
          <Typography variant="subtitle2" gutterBottom>
            Policies referenced above
          </Typography>
          <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
            {RELATED.map((doc) => (
              <Link
                key={doc.path}
                href={storefrontLink(doc.path)}
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
              >
                {doc.label}
              </Link>
            ))}
          </Stack>
        </div>
      </Stack>
    </DialogContent>

    <DialogActions>
      <Link
        href={storefrontLink('/seller-agreement')}
        target="_blank"
        rel="noopener noreferrer"
        variant="body2"
        sx={{ mr: 'auto' }}
      >
        Open the full agreement
      </Link>
      <Button color="inherit" onClick={onClose}>
        Close
      </Button>
      {!alreadyAccepted && (
        <Button
          variant="contained"
          onClick={() => {
            onAccept();
            onClose();
          }}
        >
          I have read and agree
        </Button>
      )}
    </DialogActions>
  </Dialog>
);
