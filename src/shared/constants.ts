import type { IndentStatus, MovementType, Role, TransferStatus } from "./types";

export const ROLES: { value: Role; label: string; description: string }[] = [
  { value: "admin", label: "Administrator", description: "Full access, master data, users and adjustments" },
  { value: "manager", label: "Store Manager", description: "Receipts, indents, transfers and stock records" },
  { value: "approver", label: "Approving Officer", description: "Approve or reject indents and review stock" },
  { value: "issuer", label: "Issuing Officer", description: "Issue approved indents and receive transfers" },
  { value: "auditor", label: "Auditor", description: "Read-only access to records, reports and audit trail" },
];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrator",
  manager: "Store Manager",
  approver: "Approving Officer",
  issuer: "Issuing Officer",
  auditor: "Auditor",
};

export const INDENT_STATUS_LABELS: Record<IndentStatus, string> = {
  pending: "Pending approval",
  approved: "Approved",
  rejected: "Rejected",
  issued: "Issued",
  cancelled: "Cancelled",
};

export const TRANSFER_STATUS_LABELS: Record<TransferStatus, string> = {
  pending: "Pending dispatch",
  dispatched: "In transit",
  received: "Received",
  cancelled: "Cancelled",
};

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  receipt: "Receipt",
  issue: "Issue",
  transfer_out: "Transfer out",
  transfer_in: "Transfer in",
  adjustment_in: "Adjustment (+)",
  adjustment_out: "Adjustment (−)",
  return: "Return",
};

export const MOVEMENT_STYLES: Record<MovementType, string> = {
  receipt: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  issue: "bg-amber-50 text-amber-700 ring-amber-200",
  transfer_out: "bg-sky-50 text-sky-700 ring-sky-200",
  transfer_in: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  adjustment_in: "bg-teal-50 text-teal-700 ring-teal-200",
  adjustment_out: "bg-rose-50 text-rose-700 ring-rose-200",
  return: "bg-slate-100 text-slate-700 ring-slate-200",
};

export const UNITS = [
  "Piece",
  "Ream",
  "Box",
  "Pack",
  "Packet",
  "Roll",
  "Kg",
  "Litre",
  "Metre",
  "Set",
  "Bundle",
];

export const PRIORITIES = [
  { value: "normal", label: "Normal" },
  { value: "urgent", label: "Urgent" },
];

export const DATE_FORMAT = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export const DATE_TIME_FORMAT = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const MONEY = (n: number | null | undefined) => {
  const v = Number(n ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(v);
};

export const NUM = (n: number | null | undefined, digits = 0) => {
  const v = Number(n ?? 0);
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(v);
};
