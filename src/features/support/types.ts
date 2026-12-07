// Mirrors backend `src/modules/support/support.types.ts`.

export type SupportCategory =
  | 'return'
  | 'refund'
  | 'grievance'
  | 'product_quality'
  | 'delivery'
  /** A seller stuck listing something — the category that can grant support access. */
  | 'product_support'
  | 'other';

/**
 * Promoters raise tickets too — the model has allowed it all along, and the
 * API stamps the raiser's own role onto every message they send. Leaving
 * PROMOTER out of these unions did not stop one arriving; it only meant the
 * UI labelled a promoter "Buyer".
 */
export type SupportRaiserRole = 'BUYER' | 'SELLER' | 'PROMOTER';

export type SupportStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'ESCALATED' | 'CLOSED';

/**
 * What the queue can be filtered to. `unresolved` is not a status a ticket
 * holds — it is Open and In progress together, which is the set the dashboard's
 * "Open tickets" card counts.
 */
export type SupportStatusFilter = SupportStatus | 'unresolved';

export type SupportEscalationLevel = 'support' | 'cluster' | 'super';

export type SupportResolutionAction = 'refund' | 'replacement' | 'rejected' | 'other';

export interface SupportTicketEvent {
  event: string;
  at: string;
  byUserId: string | null;
  notes?: string;
  fromStatus?: SupportStatus;
  toStatus?: SupportStatus;
  fromLevel?: SupportEscalationLevel;
  toLevel?: SupportEscalationLevel;
}

export type SupportMessageAuthorRole = 'BUYER' | 'SELLER' | 'PROMOTER' | 'STAFF';

export type SupportMessageChannel = 'in_app' | 'email' | 'call';

/**
 * One file sent with a message.
 *
 * `s3Key` is the stored object — a uuid in a private bucket, never shown.
 * `fileName` is what the sender called it, which is the name worth displaying.
 */
export interface SupportMessageAttachment {
  s3Key: string;
  fileName: string;
  contentType: string;
  sizeBytes: number | null;
}

export interface SupportTicketMessage {
  _id?: string;
  /** Empty when the message is files alone — a photo needs no caption. */
  body: string;
  authorId: string;
  authorRole: SupportMessageAuthorRole;
  internal: boolean;
  channel?: SupportMessageChannel;
  attachments?: SupportMessageAttachment[];
  at: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  raisedBy: string;
  raiserRole: SupportRaiserRole;
  category: SupportCategory;
  subject: string;
  description: string;
  orderId: string | null;
  clusterId: string | null;
  attachments: string[];
  /** Names for the files sent with the ticket's original request. */
  attachmentFiles?: SupportMessageAttachment[];
  assignedTo: string | null;
  status: SupportStatus;
  escalationLevel: SupportEscalationLevel;
  sla: {
    responseDueAt: string;
    resolutionDueAt: string;
    firstResponseAt: string | null;
    resolvedAt: string | null;
  };
  resolution: {
    action: SupportResolutionAction | null;
    by: string | null;
    at: string | null;
    notes: string | null;
  };
  refundIssued: {
    amountInr: number;
    at: string;
    by: string;
  } | null;
  history: SupportTicketEvent[];
  messages: SupportTicketMessage[];
  createdAt: string;
  updatedAt: string;
}

/** Shape returned by GET /support/tickets/:id. */
export interface TicketDetailResponse {
  ticket: SupportTicket;
  sla: {
    responseBreached: boolean;
    resolutionBreached: boolean;
  };
}

export type TicketsSort = 'newest' | 'oldest' | 'due_soon' | 'status_asc' | 'status_desc';

export interface TicketsListQuery {
  status?: SupportStatusFilter;
  category?: SupportCategory;
  escalationLevel?: SupportEscalationLevel;
  clusterId?: string;
  /** Either a user ObjectId, or the literal "none" for unassigned tickets. */
  assignedTo?: string;
  /** Matches the ticket number or the subject. */
  q?: string;
  sort?: TicketsSort;
  page: number;
  limit: number;
}

export interface TicketsListMeta {
  total: number;
  page: number;
  limit: number;
  /**
   * Tickets per status for the current filter, ignoring the status filter —
   * what the list's tabs show beside their labels. `all` is the sum.
   */
  counts?: Partial<Record<SupportStatus | 'all', number>>;
}
