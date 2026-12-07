import { useRef, useState, type ChangeEvent } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';

import { varAlpha } from '@/theme/styles';
import { uploadToPresignedUrl } from '@/lib/s3-upload';

import { Iconify } from '@/components/iconify';

import type { SupportMessageAttachment as MessageFile } from './types';

// ----------------------------------------------------------------------

/** The API caps a ticket at 10 attachments. */
export const MAX_ATTACHMENTS = 10;

/**
 * Per file. Nothing enforces this server-side, so it is a courtesy: a 40MB
 * phone photo over a rural connection fails slowly and confusingly, and it is
 * kinder to say no immediately.
 */
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const ACCEPT = 'image/*,application/pdf';

const EXT_ICON: Record<string, string> = {
  pdf: 'solar:file-text-bold',
  png: 'solar:gallery-bold',
  jpg: 'solar:gallery-bold',
  jpeg: 'solar:gallery-bold',
  webp: 'solar:gallery-bold',
  heic: 'solar:gallery-bold',
};

export const extOf = (name: string): string =>
  name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';

export const iconForFile = (nameOrKey: string): string =>
  EXT_ICON[extOf(nameOrKey)] ?? 'solar:paperclip-bold';

const prettySize = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// ----------------------------------------------------------------------

/** One file the user has chosen but not yet sent. */
export interface PendingFile {
  id: string;
  file: File;
}

export const makePending = (file: File): PendingFile => ({
  id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
  file,
});

/**
 * Validate a browser FileList against what is already queued or stored.
 * Returns the files worth keeping plus a message for anything refused, so the
 * caller can say why rather than silently dropping them.
 */
export const screenFiles = (
  list: FileList | null,
  alreadyHave: number,
): { accepted: PendingFile[]; problem: string | null } => {
  const files = [...(list ?? [])];
  if (files.length === 0) return { accepted: [], problem: null };

  const tooBig = files.filter((f) => f.size > MAX_FILE_BYTES);
  const fits = files.filter((f) => f.size <= MAX_FILE_BYTES);
  const room = Math.max(0, MAX_ATTACHMENTS - alreadyHave);
  const accepted = fits.slice(0, room).map(makePending);

  const problems: string[] = [];
  if (tooBig.length) {
    problems.push(
      `${tooBig.map((f) => f.name).join(', ')} — over ${prettySize(MAX_FILE_BYTES)}`,
    );
  }
  if (fits.length > room) {
    problems.push(`only ${MAX_ATTACHMENTS} files per ticket, so ${fits.length - room} skipped`);
  }
  return { accepted, problem: problems.length ? problems.join('. ') : null };
};

/**
 * Uploads each pending file to a ticket and records it.
 *
 * Returns the names that failed rather than throwing on the first one: a
 * half-attached ticket is still a raised ticket, and the person needs to know
 * which file to try again, not that "something went wrong".
 */
export const uploadPendingFiles = async (
  ticketId: string,
  pending: PendingFile[],
  presign: (input: {
    ticketId: string;
    contentType: string;
    ext?: string;
  }) => Promise<{ url: string; headers?: Record<string, string>; s3Key?: string; key?: string }>,
  append: (input: {
    ticketId: string;
    s3Key: string;
    fileName?: string;
    contentType?: string;
    sizeBytes?: number;
  }) => Promise<unknown>,
): Promise<{ failed: string[] }> => {
  const failed: string[] = [];

  for (const item of pending) {
    const contentType = item.file.type || 'application/octet-stream';
    try {
      const signed = await presign({
        ticketId,
        contentType,
        ext: extOf(item.file.name) || undefined,
      });
      const key = await uploadToPresignedUrl(signed, item.file);
      if (!key) throw new Error('No key returned');
      await append({
        ticketId,
        s3Key: key,
        fileName: item.file.name,
        contentType,
        sizeBytes: item.file.size,
      });
    } catch {
      failed.push(item.file.name);
    }
  }

  return { failed };
};

// ----------------------------------------------------------------------

type PickerProps = {
  pending: PendingFile[];
  onChange: (next: PendingFile[]) => void;
  /** Files already stored on the ticket, so the cap counts them too. */
  existingCount?: number;
  disabled?: boolean;
};

/**
 * Choose files now, send them later — used when raising a ticket, where the
 * ticket does not exist yet and so has no id to upload against.
 */
export function TicketAttachmentPicker({
  pending,
  onChange,
  existingCount = 0,
  disabled,
}: PickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const total = pending.length + existingCount;
  const full = total >= MAX_ATTACHMENTS;

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const { accepted, problem: why } = screenFiles(e.target.files, total);
    setProblem(why);
    if (accepted.length) onChange([...pending, ...accepted]);
    // Let the same file be chosen again after a removal.
    e.target.value = '';
  };

  return (
    <Stack spacing={1.5}>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple
        accept={ACCEPT}
        onChange={onPick}
        disabled={disabled || full}
      />

      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
        <Button
          variant="outlined"
          color="inherit"
          disabled={disabled || full}
          onClick={() => inputRef.current?.click()}
          startIcon={<Iconify icon="solar:paperclip-bold" />}
        >
          Attach files
        </Button>
        <Box sx={{ typography: 'caption', color: 'text.disabled' }}>
          Photos or PDFs, up to {prettySize(MAX_FILE_BYTES)} each · {total} of {MAX_ATTACHMENTS}
        </Box>
      </Stack>

      {problem && (
        <Alert severity="warning" onClose={() => setProblem(null)}>
          {problem}
        </Alert>
      )}

      {pending.length > 0 && (
        <Stack spacing={1}>
          {pending.map((item) => (
            <Stack
              key={item.id}
              direction="row"
              spacing={1.5}
              alignItems="center"
              sx={{
                p: 1,
                pl: 1.5,
                borderRadius: 1,
                bgcolor: 'background.neutral',
              }}
            >
              <Iconify
                width={20}
                icon={iconForFile(item.file.name)}
                sx={{ flexShrink: 0, color: 'text.secondary' }}
              />
              <Box
                sx={{
                  flexGrow: 1,
                  minWidth: 0,
                  typography: 'body2',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.file.name}
              </Box>
              <Box sx={{ flexShrink: 0, typography: 'caption', color: 'text.disabled' }}>
                {prettySize(item.file.size)}
              </Box>
              <Tooltip title="Remove" placement="top" arrow>
                <IconButton
                  size="small"
                  disabled={disabled}
                  onClick={() => onChange(pending.filter((p) => p.id !== item.id))}
                >
                  <Iconify width={16} icon="mingcute:close-line" />
                </IconButton>
              </Tooltip>
            </Stack>
          ))}
        </Stack>
      )}
    </Stack>
  );
}

// ----------------------------------------------------------------------

// ----------------------------------------------------------------------
// Files that travel with a message
//
// The older flow uploaded a file and then called `append`, which stapled it to
// the ticket's original request. That is right for files chosen while raising
// a ticket and wrong for everything after: a photo sent with a reply belongs
// to that reply. These helpers stop at the upload and hand the keys back, so
// the message carries them in the one request the Send button fires.
// ----------------------------------------------------------------------

/** One file in the reply box, with however far its upload has got. */
export interface ComposerFile extends PendingFile {
  /** 0–1 while uploading, undefined before it starts. */
  progress?: number;
  /** Set when the last attempt failed; the file stays so it can be retried. */
  failed?: boolean;
}

export interface UploadedAttachment {
  s3Key: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

/**
 * Uploads each file and returns what the message should carry.
 *
 * Failures come back rather than throwing, so one bad file does not discard
 * the note somebody typed or the four photos that did go up. The caller keeps
 * the failures in the box and the person presses Send again — that is the
 * retry.
 */
export const uploadForMessage = async (
  ticketId: string,
  files: ComposerFile[],
  presign: (input: {
    ticketId: string;
    contentType: string;
    ext?: string;
  }) => Promise<{ url: string; headers?: Record<string, string>; s3Key?: string; key?: string }>,
  onProgress?: (id: string, fraction: number) => void,
): Promise<{ attachments: UploadedAttachment[]; failed: string[] }> => {
  const attachments: UploadedAttachment[] = [];
  const failed: string[] = [];

  for (const item of files) {
    const contentType = item.file.type || 'application/octet-stream';
    try {
      const signed = await presign({
        ticketId,
        contentType,
        ext: extOf(item.file.name) || undefined,
      });
      const key = await uploadToPresignedUrl(signed, item.file, (f) =>
        onProgress?.(item.id, f),
      );
      if (!key) throw new Error('No key returned');
      attachments.push({
        s3Key: key,
        fileName: item.file.name,
        contentType,
        sizeBytes: item.file.size,
      });
    } catch {
      failed.push(item.id);
    }
  }

  return { attachments, failed };
};

// ----------------------------------------------------------------------

/**
 * The rows under the reply box — what is about to be sent.
 *
 * Each can be taken off before Send, shows its own progress while going up,
 * and stays put with the reason if it fails, so pressing Send again retries
 * just that file.
 */
export function ComposerFileList({
  files,
  onRemove,
  disabled,
}: {
  files: ComposerFile[];
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  if (files.length === 0) return null;

  return (
    <Stack spacing={1}>
      {files.map((item) => (
        <Box
          key={item.id}
          sx={{
            p: 1,
            pl: 1.5,
            borderRadius: 1,
            bgcolor: 'background.neutral',
            ...(item.failed && {
              bgcolor: (theme) => varAlpha(theme.vars.palette.error.mainChannel, 0.08),
            }),
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Iconify
              width={20}
              icon={iconForFile(item.file.name)}
              sx={{ flexShrink: 0, color: item.failed ? 'error.main' : 'text.secondary' }}
            />
            <Box
              sx={{
                flexGrow: 1,
                minWidth: 0,
                typography: 'body2',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
              }}
            >
              {item.file.name}
            </Box>
            <Box sx={{ flexShrink: 0, typography: 'caption', color: 'text.disabled' }}>
              {prettySize(item.file.size)}
            </Box>
            <Tooltip title="Remove" placement="top" arrow>
              <IconButton size="small" disabled={disabled} onClick={() => onRemove(item.id)}>
                <Iconify width={16} icon="mingcute:close-line" />
              </IconButton>
            </Tooltip>
          </Stack>

          {typeof item.progress === 'number' && item.progress < 1 && !item.failed && (
            <LinearProgress
              variant="determinate"
              value={Math.round(item.progress * 100)}
              sx={{ mt: 0.75, height: 4, borderRadius: 1 }}
            />
          )}

          {item.failed && (
            <Box sx={{ mt: 0.5, typography: 'caption', color: 'error.main' }}>
              Did not upload. Press Send again to retry this file.
            </Box>
          )}
        </Box>
      ))}
    </Stack>
  );
}

// ----------------------------------------------------------------------

const nameFromKey = (key: string): string => {
  const base = key.split('/').pop() ?? key;
  const ext = extOf(base);
  return ext ? `attachment.${ext}` : 'attachment';
};

/**
 * The files that came with the ticket's original request.
 *
 * `attachmentFiles` holds them under their real names, but only for tickets
 * raised since names started being kept. Older tickets have bare keys in the
 * flat `attachments` list, so anything there that no message claims is treated
 * as part of the request — otherwise the upgrade would have quietly hidden
 * every file on every existing ticket.
 */
export const requestFiles = (ticket: {
  attachments?: string[];
  attachmentFiles?: MessageFile[];
  messages?: Array<{ attachments?: MessageFile[] }>;
}): MessageFile[] => {
  if (ticket.attachmentFiles?.length) return ticket.attachmentFiles;

  const claimed = new Set(
    (ticket.messages ?? []).flatMap((m) => (m.attachments ?? []).map((a) => a.s3Key)),
  );
  return (ticket.attachments ?? [])
    .filter((key) => !claimed.has(key))
    .map((key) => ({
      s3Key: key,
      fileName: nameFromKey(key),
      contentType: '',
      sizeBytes: null,
    }));
};
