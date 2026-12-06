export type Role = "admin" | "manager" | "approver" | "issuer" | "auditor";

export type IndentStatus = "pending" | "approved" | "rejected" | "issued" | "cancelled";
export type TransferStatus = "pending" | "dispatched" | "received" | "cancelled";
export type MovementType =
  | "receipt"
  | "issue"
  | "transfer_out"
  | "transfer_in"
  | "adjustment_in"
  | "adjustment_out"
  | "return";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  designation: string | null;
}

export interface Store {
  id: string;
  code: string;
  name: string;
  location: string | null;
  active: number;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
}

export interface Department {
  id: string;
  code: string | null;
  name: string;
  contact: string | null;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string | null;
  address: string | null;
  active: number;
}

export interface Item {
  id: string;
  code: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  unit: string;
  reorderLevel: number;
  unitPrice: number;
  description: string | null;
  active: number;
  totalStock?: number;
  createdAt?: string;
}

export interface StockByStore {
  storeId: string;
  storeName: string;
  qty: number;
}

export interface Receipt {
  id: string;
  refNo: string;
  supplierId: string | null;
  supplierName: string | null;
  storeId: string;
  storeName: string;
  receivedDate: string;
  challanNo: string | null;
  invoiceNo: string | null;
  remarks: string | null;
  totalValue: number;
  createdByName: string | null;
  createdAt: string;
  lineCount?: number;
  totalQty?: number;
}

export interface ReceiptLine {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ReceiptDetail extends Receipt {
  lines: ReceiptLine[];
}

export interface Indent {
  id: string;
  refNo: string;
  departmentId: string;
  departmentName: string;
  storeId: string;
  storeName: string;
  requestedByName: string | null;
  purpose: string | null;
  priority: "normal" | "urgent";
  status: IndentStatus;
  requestedByUserName: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  lineCount?: number;
  totalRequested?: number;
}

export interface IndentLine {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  qtyRequested: number;
  qtyApproved: number;
  qtyIssued: number;
  available: number;
}

export interface IndentDetail extends Indent {
  lines: IndentLine[];
  issueId: string | null;
  issueRefNo: string | null;
}

export interface Issue {
  id: string;
  refNo: string;
  indentId: string | null;
  indentRefNo: string | null;
  storeId: string;
  storeName: string;
  issuedTo: string | null;
  issueDate: string;
  remarks: string | null;
  totalValue: number;
  createdByName: string | null;
  createdAt: string;
  lineCount?: number;
  totalQty?: number;
}

export interface IssueDetail extends Issue {
  lines: ReceiptLine[];
}

export interface Transfer {
  id: string;
  refNo: string;
  fromStoreId: string;
  fromStoreName: string;
  toStoreId: string;
  toStoreName: string;
  status: TransferStatus;
  remarks: string | null;
  createdByName: string | null;
  dispatchedByName: string | null;
  dispatchedAt: string | null;
  receivedByName: string | null;
  receivedAt: string | null;
  createdAt: string;
  lineCount?: number;
  totalQty?: number;
}

export interface TransferLine {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  qty: number;
  available: number;
}

export interface TransferDetail extends Transfer {
  lines: TransferLine[];
}

export interface LedgerEntry {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  storeId: string;
  storeName: string;
  movementType: MovementType;
  qtyIn: number;
  qtyOut: number;
  unitPrice: number;
  referenceType: string | null;
  referenceNo: string | null;
  departmentName: string | null;
  counterpartyStoreName: string | null;
  remarks: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  actorName: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  ip: string | null;
  createdAt: string;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  designation: string | null;
  active: number;
  createdAt: string;
}

export interface LowStockItem {
  itemId: string;
  code: string;
  name: string;
  unit: string;
  categoryName: string | null;
  totalStock: number;
  reorderLevel: number;
  unitPrice: number;
  avgMonthlyUse: number;
  suggestedReorder: number;
}

export interface DashboardData {
  kpis: {
    totalItems: number;
    totalStockValue: number;
    lowStockCount: number;
    pendingApprovals: number;
    receiptsThisMonth: number;
    issuesThisMonth: number;
    activeStores: number;
  };
  lowStock: LowStockItem[];
  recentMovements: LedgerEntry[];
  monthlySeries: { month: string; receipts: number; issues: number }[];
  pendingApprovals: Indent[];
  storeSummary: { storeId: string; storeName: string; items: number; qty: number; value: number }[];
  categorySummary: { category: string; qty: number; value: number }[];
  topConsumed: { itemId: string; code: string; name: string; unit: string; qty: number; value: number }[];
  generatedAt: string;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export interface StockReportRow {
  itemId: string;
  code: string;
  name: string;
  categoryName: string | null;
  unit: string;
  unitPrice: number;
  reorderLevel: number;
  totalStock: number;
  stockValue: number;
  status: "ok" | "low" | "out";
  stores: Record<string, number>;
}

export interface ConsumptionReportRow {
  departmentId: string;
  departmentName: string;
  indentCount: number;
  qty: number;
  value: number;
}
