import type { Role } from "./types";

export const can = {
  manageMaster: (r: Role) => r === "admin",
  manageUsers: (r: Role) => r === "admin",
  recordReceipt: (r: Role) => r === "admin" || r === "manager",
  createIndent: (r: Role) => r === "admin" || r === "manager",
  approveIndent: (r: Role) => r === "admin" || r === "approver",
  issueIndent: (r: Role) => r === "admin" || r === "issuer",
  createTransfer: (r: Role) => r === "admin" || r === "manager",
  dispatchTransfer: (r: Role) => r === "admin" || r === "manager",
  receiveTransfer: (r: Role) => r === "admin" || r === "manager" || r === "issuer",
  adjustStock: (r: Role) => r === "admin",
  viewAudit: (r: Role) => r === "admin" || r === "auditor",
};
