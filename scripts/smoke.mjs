/**
 * End-to-end smoke test for the PressStock API.
 *
 * Usage:
 *   1. npm run build
 *   2. npx wrangler dev --port 8787
 *   3. node scripts/smoke.mjs
 *
 * The test creates a few records in the local D1 database. Run it against a
 * throwaway local database, not production.
 */
const BASE = process.env.BASE_URL || "http://127.0.0.1:8787/api";
let cookie = "";
let passed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function stockOf(itemDetail, storeId) {
  const row = (itemDetail.stockByStore ?? []).find((s) => s.storeId === storeId);
  return Number(row?.qty ?? 0);
}

async function req(path, { method = "GET", body, expect = 200 } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (res.status !== expect) {
    const detail = typeof json === "string" ? json : JSON.stringify(json);
    throw new Error(`${method} ${path} → ${res.status} (expected ${expect}): ${detail}`);
  }
  return json;
}

async function login(email, password) {
  cookie = "";
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const text = await res.text();
  assert(res.status === 200, `Login failed for ${email}: ${res.status} ${text}`);
  const setCookie = res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""];
  const session = setCookie.map((c) => c.split(";")[0]).find((c) => c.startsWith("ps_session="));
  assert(session, "Login did not return a ps_session cookie");
  cookie = session;
  return JSON.parse(text).user;
}

async function step(name, fn) {
  process.stdout.write(`- ${name} … `);
  await fn();
  passed += 1;
  console.log("ok");
}

const results = {};

async function main() {
  await step("health check", async () => {
    const health = await req("/health");
    assert(health.ok === true, "Health endpoint did not return ok");
  });

  let meta;
  await step("admin login + dashboard", async () => {
    const user = await login("admin@pressstock.local", "Admin@123");
    assert(user.role === "admin", "Admin login returned wrong role");
    const dash = await req("/dashboard");
    assert(dash.kpis, "Dashboard payload missing kpis");
    assert(dash.lowStock, "Dashboard payload missing low-stock list");
    results.dashboard = dash;
  });

  await step("meta and read endpoints", async () => {
    meta = await req("/meta");
    assert(meta.stores.length >= 3, "Expected seeded stores");
    assert(meta.items.length >= 20, "Expected seeded items");
    assert(meta.departments.length >= 8, "Expected seeded departments");
    await req("/items?pageSize=5");
    await req("/receipts?pageSize=5");
    await req("/indents?pageSize=5");
    await req("/transfers?pageSize=5");
    await req("/ledger?pageSize=5");
    await req("/users");
    await req("/audit?pageSize=5");
    await req("/audit/actions");
    await req("/reports/stock");
    await req("/reports/consumption");
    await req("/reports/pending");
  });

  await step("reports item ledger", async () => {
    const itemId = meta.items[0].id;
    const ledger = await req(`/reports/item-ledger?itemId=${itemId}`);
    assert(ledger.item.id === itemId, "Item ledger returned the wrong item");
    assert(Array.isArray(ledger.data), "Item ledger data is not an array");
  });

  await step("master data create + edit", async () => {
    const stamp = Date.now().toString().slice(-6);
    const store = await req("/stores", {
      method: "POST",
      body: { code: `T${stamp}`, name: `Smoke Store ${stamp}`, location: "Guwahati" },
      expect: 201,
    });
    assert(store.store.id, "Store create returned no id");
    await req(`/stores/${store.store.id}`, { method: "PATCH", body: { name: `Smoke Store ${stamp} edited` } });

    const category = await req("/categories", {
      method: "POST",
      body: { name: `Smoke Category ${stamp}`, description: "Temporary" },
      expect: 201,
    });
    assert(category.id, "Category create returned no id");

    const department = await req("/departments", {
      method: "POST",
      body: { code: `D${stamp}`, name: `Smoke Department ${stamp}`, contact: "smoke@example.com" },
      expect: 201,
    });
    assert(department.id, "Department create returned no id");

    const supplier = await req("/suppliers", {
      method: "POST",
      body: { name: `Smoke Supplier ${stamp}`, contact: "smoke@example.com", address: "Guwahati" },
      expect: 201,
    });
    assert(supplier.id, "Supplier create returned no id");

    const item = await req("/items", {
      method: "POST",
      body: {
        code: `SMK-${stamp}`,
        name: `Smoke Test Paper ${stamp}`,
        categoryId: category.id,
        unit: "Ream",
        reorderLevel: 5,
        unitPrice: 320,
        description: "Created by smoke test",
      },
      expect: 201,
    });
    assert(item.item.id, "Item create returned no id");
    results.smokeItemId = item.item.id;
    results.smokeStoreId = store.store.id;
  });

  await step("stock adjustment posts to ledger", async () => {
    const itemId = results.smokeItemId;
    const storeId = results.smokeStoreId;
    await req(`/items/${itemId}/adjust`, {
      method: "POST",
      body: { storeId, qty: 25, reason: "Smoke test opening balance" },
    });
    const updated = await req(`/items/${itemId}`);
    assert(stockOf(updated, storeId) === 25, `Expected 25 in stock, got ${stockOf(updated, storeId)}`);
  });

  let receiptId;
  await step("manager records receipt", async () => {
    await login("manager@pressstock.local", "Manager@123");
    const res = await req("/receipts", {
      method: "POST",
      body: {
        supplierId: meta.suppliers[0].id,
        storeId: meta.stores[0].id,
        receivedDate: new Date().toISOString().slice(0, 10),
        challanNo: `SMOKE-CH-${Date.now()}`,
        invoiceNo: "SMOKE-INV-1",
        remarks: "Smoke test receipt",
        lines: [
          { itemId: meta.items[0].id, qty: 40, unitPrice: 100 },
          { itemId: meta.items[1].id, qty: 10, unitPrice: 250 },
        ],
      },
      expect: 201,
    });
    receiptId = res.id;
    assert(res.refNo.startsWith("DPS/GRN/"), "Unexpected GRN reference");
    const receipt = await req(`/receipts/${receiptId}`);
    assert(receipt.receipt.lines.length === 2, "Receipt detail did not return both lines");
  });

  let indentId;
  let indentLineId;
  await step("manager raises indent", async () => {
    const res = await req("/indents", {
      method: "POST",
      body: {
        departmentId: meta.departments[0].id,
        storeId: meta.stores[0].id,
        requestedByName: "Smoke Section Officer",
        purpose: "Smoke test indent",
        priority: "urgent",
        lines: [{ itemId: meta.items[0].id, qtyRequested: 5 }],
      },
      expect: 201,
    });
    indentId = res.id;
    assert(res.refNo.startsWith("DPS/IND/"), "Unexpected indent reference");
    const detail = await req(`/indents/${indentId}`);
    assert(detail.indent.lines.length === 1, "Indent detail did not return lines");
    indentLineId = detail.indent.lines[0].id;
  });

  await step("manager cannot approve own indent", async () => {
    await req(`/indents/${indentId}/approve`, { method: "POST", body: {}, expect: 403 });
  });

  await step("approver partially approves indent", async () => {
    await login("approver@pressstock.local", "Approver@123");
    await req(`/indents/${indentId}/approve`, {
      method: "POST",
      body: { lines: [{ id: indentLineId, qtyApproved: 3 }] },
    });
    const detail = await req(`/indents/${indentId}`);
    assert(detail.indent.status === "approved", "Indent was not approved");
    assert(Number(detail.indent.lines[0].qtyApproved) === 3, "Approved quantity was not saved");
  });

  await step("issuer issues approved indent", async () => {
    await login("issuer@pressstock.local", "Issuer@123");
    const issue = await req(`/indents/${indentId}/issue`, {
      method: "POST",
      body: { issuedTo: "Smoke Recipient", remarks: "Smoke test issue" },
    });
    assert(issue.issueId, "Issue endpoint returned no issue id");
    const detail = await req(`/indents/${indentId}`);
    assert(detail.indent.status === "issued", "Indent was not marked issued");
    assert(detail.indent.issueId, "Indent detail does not include its issue");
  });

  let transferId;
  await step("transfer dispatch + receive updates balances", async () => {
    await login("manager@pressstock.local", "Manager@123");
    const before = await req(`/items/${meta.items[0].id}`);
    const from = meta.stores[0].id;
    const to = meta.stores[1].id;
    const fromBefore = stockOf(before, from);
    const toBefore = stockOf(before, to);
    const res = await req("/transfers", {
      method: "POST",
      body: {
        fromStoreId: from,
        toStoreId: to,
        remarks: "Smoke test transfer",
        lines: [{ itemId: meta.items[0].id, qty: 2 }],
      },
      expect: 201,
    });
    transferId = res.id;
    await req(`/transfers/${transferId}/dispatch`, { method: "POST", body: {} });
    const afterDispatch = await req(`/items/${meta.items[0].id}`);
    assert(
      stockOf(afterDispatch, from) === fromBefore - 2,
      "Source store was not debited on dispatch",
    );

    await login("issuer@pressstock.local", "Issuer@123");
    await req(`/transfers/${transferId}/receive`, { method: "POST", body: {} });
    const afterReceive = await req(`/items/${meta.items[0].id}`);
    assert(
      stockOf(afterReceive, to) === toBefore + 2,
      "Destination store was not credited on receipt",
    );
    const transfer = await req(`/transfers/${transferId}`);
    assert(transfer.transfer.status === "received", "Transfer was not marked received");
  });

  await step("admin creates and updates a user", async () => {
    await login("admin@pressstock.local", "Admin@123");
    const stamp = Date.now().toString().slice(-6);
    const created = await req("/users", {
      method: "POST",
      body: {
        name: "Smoke Auditor",
        email: `smoke.auditor.${stamp}@pressstock.local`,
        password: "SmokeTest@123",
        role: "auditor",
        designation: "Smoke Test",
      },
      expect: 201,
    });
    results.smokeUserId = created.id;
    await req(`/users/${created.id}`, {
      method: "PATCH",
      body: { name: "Smoke Auditor Edited", role: "auditor", active: 1 },
    });
  });

  await step("auditor has read-only audit access", async () => {
    await login("auditor@pressstock.local", "Auditor@123");
    await req("/audit?pageSize=10");
    await req("/receipts", {
      method: "POST",
      body: {
        storeId: meta.stores[0].id,
        receivedDate: new Date().toISOString().slice(0, 10),
        lines: [{ itemId: meta.items[0].id, qty: 1, unitPrice: 1 }],
      },
      expect: 403,
    });
  });

  await step("dashboard reflects new ledger activity", async () => {
    await login("admin@pressstock.local", "Admin@123");
    const dash = await req("/dashboard");
    assert(dash.kpis.totalStockValue >= 0, "Dashboard total value missing");
    const recent = await req("/ledger/recent");
    assert(Array.isArray(recent.data), "Recent ledger response is malformed");
    assert(recent.data.length > 0, "Recent ledger is empty after smoke activity");
  });

  const audit = await req("/audit?pageSize=100&action=receipt.create");
  assert(Array.isArray(audit.data), "Audit response is malformed");

  console.log(`\nAll ${passed} smoke checks passed.`);
  console.log(`Created receipt ${receiptId}, indent ${indentId}, transfer ${transferId}.`);
}

main().catch((err) => {
  console.error("\nSmoke test failed:", err.message);
  if (err.stack) console.error(err.stack.split("\n").slice(1, 5).join("\n"));
  process.exitCode = 1;
});
