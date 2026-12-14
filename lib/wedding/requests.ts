/** Custom-event requests: the words shared by the forms, the API and the admin page. Browser-safe. */
export const REQUEST_KINDS = ["template", "website"] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

export const REQUEST_STATUSES = ["pending", "under_review", "needs_info", "approved", "rejected", "completed"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const KIND_LABELS: Record<RequestKind, string> = { template: "Custom template", website: "Complete website" };
export const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: "Pending", under_review: "Under review", needs_info: "More information needed",
  approved: "Approved", rejected: "Rejected", completed: "Completed",
};

/** The design used by "Build My Own Website", and for a requested website until the admin changes it. */
export const CUSTOM_STARTER_ID = "custom-starter";
export const MAX_REQUEST_FILES = 3;
export const MAX_OPEN_REQUESTS = 3;
export const isOpenRequest = (status: string) => status !== "rejected" && status !== "completed";

export type RequestView = {
  id: string; kind: RequestKind; status: RequestStatus;
  eventName: string; eventType: string; description: string; features: string; style: string;
  colours: string; links: string[]; extra: string;
  files: string[];
  messages: { from: "admin" | "user"; text: string; at: string }[];
  quotedPrice: number | null; currency: string; assigned: boolean; createdAt: string;
  /** Admin views only. */
  adminNote?: string; templateId?: string; weddingId?: string;
  account?: { name: string; email: string; phone: string };
};
