import { resolve } from "node:path";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const OUT = resolve(process.cwd(), "proof", "PressStock_Field_Validation_Plan.pdf");
const APP = "NESFIC-D-39";
const LIVE = "Demo available on request during evaluation";

const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
const W = doc.internal.pageSize.getWidth();
const H = doc.internal.pageSize.getHeight();
const M = 46;
const INK = [24, 36, 33];
const MUTED = [91, 107, 103];
const BRAND = [18, 58, 53];
const ACCENT = [214, 106, 49];
const LINE = [216, 222, 218];
const SOFT = [237, 243, 239];
const WHITE = [255, 255, 255];
let pages = 1;

function page(title, kicker) {
  doc.addPage();
  pages++;
  doc.setFillColor(249, 247, 241);
  doc.rect(0, 0, W, H, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...ACCENT);
  doc.text(kicker.toUpperCase(), M, 40);
  doc.setTextColor(...INK);
  doc.setFontSize(19);
  doc.text(title, M, 66);
  doc.setDrawColor(...LINE);
  doc.line(M, 78, W - M, 78);
  return 98;
}
function body(t, y, opts = {}) {
  const size = opts.size ?? 9;
  doc.setFont("helvetica", opts.bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(...(opts.color ?? INK));
  const lines = doc.splitTextToSize(t, opts.width ?? W - M * 2);
  doc.text(lines, M, y);
  return y + lines.length * (size + 3.4) + (opts.after ?? 6);
}
function h2(t, y) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...INK);
  doc.text(t, M, y);
  return y + 16;
}
function bullets(items, y, size = 8.6) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(size);
  doc.setTextColor(...INK);
  for (const it of items) {
    const lines = doc.splitTextToSize(it, W - M * 2 - 16);
    doc.setFillColor(...ACCENT);
    doc.circle(M + 3, y - 3, 1.5, "F");
    doc.text(lines, M + 13, y);
    y += lines.length * (size + 3) + 4;
  }
  return y + 4;
}
function table(y, head, rows, widths, fontSize = 7.8) {
  autoTable(doc, {
    startY: y,
    head: [head],
    body: rows,
    margin: { left: M, right: M },
    styles: { font: "helvetica", fontSize, cellPadding: 4, textColor: INK, lineColor: LINE, lineWidth: 0.35, valign: "top" },
    headStyles: { fillColor: BRAND, textColor: WHITE, fontStyle: "bold", fontSize },
    alternateRowStyles: { fillColor: [250, 251, 249] },
    columnStyles: widths,
  });
  return doc.lastAutoTable.finalY + 16;
}
function note(y, text) {
  doc.setFillColor(...SOFT);
  doc.setDrawColor(...LINE);
  doc.roundedRect(M, y, W - M * 2, 48, 6, 6, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.6);
  doc.setTextColor(...INK);
  doc.text("Statement of evidence status", M + 12, y + 17);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  doc.text(doc.splitTextToSize(text, W - M * 2 - 24), M + 12, y + 31);
  return y + 60;
}

/* Cover */
doc.setFillColor(...BRAND);
doc.rect(0, 0, W, 240, "F");
doc.setFillColor(...ACCENT);
doc.rect(0, 240, W, 6, "F");
doc.setTextColor(...WHITE);
doc.setFont("helvetica", "bold");
doc.setFontSize(10);
doc.text("NESFIC 2026 / STREAM 1 / NESFIC-D-39", M, 52);
doc.setFontSize(30);
doc.text("Field Validation", M, 122);
doc.text("& Pilot Plan", M, 158);
doc.setFont("helvetica", "normal");
doc.setFontSize(11);
doc.text("PressStock - Digital Inventory & Movement Tracking", M, 192);
doc.setFontSize(9);
doc.text("Additional supporting material", M, 214);

doc.setTextColor(...INK);
let y = 280;
y = h2("Purpose of this document", y);
y = body("This addendum explains exactly how the working PressStock prototype would be validated with the Directorate of Printing & Stationery (DPS), Guwahati, once site access is provided. It contains no field results and makes no claim of a completed government pilot. It is a plan, instruments and success criteria - ready to execute.", y, { after: 10 });
y = note(y, "The prototype has laboratory validation only: 15/15 API checks, browser walkthrough and document exports. No DPS data, premises, staff time or approval has been used or claimed. Any feedback form in this document is blank and must be completed by a real reviewer before it is used as evidence.");
y = h2("Live prototype", y);
y = body("URL: " + LIVE + "  |  Demo accounts are listed in the final page of the Proof of Work PDF.", y, { size: 9, after: 8 });
y = body("Prepared for NESFIC 2026  |  November 2026", y, { size: 9 });

/* 1. Application-stage context */
y = page("Why field evidence is not expected at this stage", "01 / Context");
y = body("The official NESFIC-D-39 challenge page (version 1.0, updated 24 September 2026) states the following in its FAQs. Quoted from startup.assam.gov.in, accessed 21 November 2026:", y, { size: 9, after: 10 });
y = bullets([
  '"The pilot area, the participating sites and the arrangements for site access will be provided by the respective department to the selected teams only. Survey access during the prototype phase forms part of those arrangements."',
  '"The pilot details and success criteria will be provided by the respective department to the selected teams only."',
  '"A working prototype is not required in order to apply. Please apply at the stage your work has reached. Proposals will be evaluated on a case-to-case basis by the evaluation jury."',
], y, 8.8);
y = h2("What this means for this submission", y);
y = bullets([
  "Access to DPS stores and staff is an outcome of selection, not something an applicant can independently arrange at application time.",
  "The department says it can provide pilot access; the challenge asks for a practical way to reach the stated improvements, not completed field results.",
  "Therefore this submission offers a working MVP plus a precise, measurable validation plan - and explicitly labels laboratory evidence as laboratory evidence.",
  "No stakeholder quote, letter, survey result or pilot metric has been invented. If a genuine academic or departmental review is obtained, it will be added with the reviewer's name and date.",
], y);
y = h2("Challenge improvements this plan tests", y);
y = body("Accurate and current stock visibility; lower manual record-keeping effort; earlier identification of low-stock conditions; better transparency in issue and receipt of materials. These are the department's own stated improvement goals.", y, { size: 8.8 });

/* 2. Objectives and metrics */
y = page("Validation objectives, metrics and baselines", "02 / Design");
y = body("Each metric is measured before go-live (baseline) and during the parallel run, using the same definition. Targets are proposed for DPS agreement; they are not presented as achieved results.", y, { size: 9, after: 10 });
y = table(y, ["Objective", "Measure", "Baseline method", "Proposed target"], [
  ["Current stock visibility", "Percent item/store records matching physical count", "Count a 30-50 item sample in two stores before go-live", ">= 98 percent accuracy at week 10"],
  ["Lower manual effort", "Minutes per receipt/issue posting and report", "Time 10 sample transactions in the paper register", ">= 50 percent reduction in posting/report time"],
  ["Earlier low-stock detection", "Share of stock-outs flagged by the watchlist before they occur", "Review six months of register low-stock notes", "Majority of pilot shortages flagged in advance"],
  ["Transparent issue and receipt", "Percent movements with document reference and named actor", "Audit sample of paper issue/receipt entries", "100 percent of pilot movements attributed"],
  ["Control discipline", "Unapproved issues and ledger corrections", "Register review for the baseline period", "Zero unapproved issues; all corrections explained"],
  ["User acceptance", "Mean rating from role-based user feedback form", "No baseline; collected after UAT and pilot", ">= 4 / 5 from store, press and office users"],
], { 0: { cellWidth: 110 }, 1: { cellWidth: 112 }, 2: { cellWidth: 145 }, 3: { cellWidth: "auto" } }, 7.5);
y = h2("Evidence instruments", y);
y = bullets([
  "Baseline sheet: sampled item counts, transaction timings and exception notes captured before onboarding.",
  "Daily reconciliation sheet: system balance versus physical count, with exception reason and owner.",
  "UAT scripts: one per role, covering receipt, indent, approval, partial approval, issue, transfer, report and audit.",
  "User feedback form and observation checklist (blank templates on pages 4-5 of this document).",
  "Weekly exception log and an independent go/no-go review at week 12.",
], y, 8.5);

/* 3. Stakeholders and access */
y = page("Stakeholders, access requests and safeguards", "03 / People");
y = body("Roles below are the users named in the challenge statement. Names will be nominated by DPS after selection; none are assumed here.", y, { size: 9, after: 10 });
y = table(y, ["Stakeholder", "What we ask for", "Time needed", "What we give back"], [
  ["DPS store personnel (two stores)", "Opening balances, sample registers, 20-minute walkthrough, daily reconciliation sign-off", "30 min onboarding + 10 min/day", "Trained users, reconciliation sheet, issue log"],
  ["Assam Government Press staff", "Indent and issue workflow review, one observer during a live issue", "45 min review", "Role walkthrough and issue-note sample"],
  ["Recipient government office user", "Confirm receipt/issue note usefulness", "15 min interview", "Sample issue note and feedback form"],
  ["DPS IT / security", "Data-sharing, device and cloud-approval guidance", "Two short reviews", "Security note, data-minimisation list, migration path"],
  ["DPS approving officer", "Confirm approval hierarchy and partial-approval rule", "30 min review", "Role matrix and approval screenshots"],
], { 0: { cellWidth: 118 }, 1: { cellWidth: 168 }, 2: { cellWidth: 92 }, 3: { cellWidth: "auto" } }, 7.4);
y = h2("Safeguards", y);
y = bullets([
  "Pilot data stays non-sensitive and fictional until DPS/IT clearance; no Aadhaar, beneficiary or citizen data is requested.",
  "Opening balances are physically verified and signed off by DPS before go-live; corrections are adjustment entries in the ledger.",
  "All access remains subject to the department's data-sharing, privacy, security and administrative permissions, as the challenge states.",
  "Production deployment will follow a DPS-approved cloud decision; the free-tier Cloudflare deployment is a demonstration only.",
], y, 8.5);

/* 4. Schedule */
y = page("12-week validation schedule after selection", "04 / Timeline");
y = table(y, ["Weeks", "Activity", "Output / gate"], [
  ["1-2", "DPS nominations, signed workflow map, role matrix, item/store master, opening-balance plan, UAT scripts", "Signed requirements and baseline sheet"],
  ["3-4", "DPS item codes, reorder levels, approval hierarchy, backup/restore, security review, academic/domain review if available", "Hardened build and security note"],
  ["5-6", "UAT with each role, two training sessions, parallel-run briefing", "UAT sign-off and trained users"],
  ["7-10", "Live receipts, indents, issues and transfers in two stores and the Press; daily reconciliation; weekly exception review", "Pilot ledger and exception log"],
  ["11-12", "Measure targets, user feedback, independent review, go/no-go", "Validation report and scale decision"],
], { 0: { cellWidth: 52 }, 1: { cellWidth: 280 }, 2: { cellWidth: "auto" } }, 8);
y = h2("Go / no-go gate", y);
y = bullets([
  "Go only if stock accuracy >= 98 percent, zero unapproved issues, complete audit attribution, and mean user rating >= 4/5.",
  "No-go triggers a documented correction cycle and repeat parallel run; nothing is scaled on activity alone.",
], y, 8.6);

/* 5. Blank feedback form */
y = page("User feedback form - BLANK TEMPLATE", "05 / Instrument 1");
y = note(y, "This is a blank instrument. It has not been completed by anyone and is not evidence of feedback. Complete it only with a real reviewer, then record their name, role and date.");
y = table(y, ["Field", "Entry"], [
  ["Reviewer name / designation", "________________________________________________"],
  ["Organisation and role", "________________________________________________"],
  ["Date of review", "________________________________________________"],
  ["Prototype version / URL reviewed", "________________________________________________"],
], { 0: { cellWidth: 180 }, 1: { cellWidth: "auto" } }, 8.2);
y = h2("Rate 1 (poor) to 5 (excellent)", y);
y = table(y, ["Question", "1  2  3  4  5"], [
  ["The receipt / issue / transfer workflow matches how my store works", "[ ]  [ ]  [ ]  [ ]  [ ]"],
  ["Stock balances and low-stock alerts would help me act earlier", "[ ]  [ ]  [ ]  [ ]  [ ]"],
  ["Approval and issue controls are clear and practically enforceable", "[ ]  [ ]  [ ]  [ ]  [ ]"],
  ["Reports and audit trail would reduce manual register work", "[ ]  [ ]  [ ]  [ ]  [ ]"],
  ["I would be willing to use this in a supervised pilot", "[ ]  [ ]  [ ]  [ ]  [ ]"],
], { 0: { cellWidth: 360 }, 1: { cellWidth: "auto" } }, 8);
y = h2("Open questions", y);
y = body("1. biggest mismatch with your current register? ______________________________________________", y, { size: 8.6, after: 8 });
y = body("2. most important missing feature? _______________________________________________________", y, { size: 8.6, after: 8 });
y = body("3. what would stop you using it daily? ____________________________________________________", y, { size: 8.6, after: 10 });
y = body("Reviewer signature: ____________________________     Date: __________________", y, { size: 8.6 });

/* 6. Blank observation checklist */
y = page("Pilot observation checklist - BLANK TEMPLATE", "06 / Instrument 2");
y = note(y, "Blank checklist for use during a supervised pilot. Do not mark a box unless the observation actually happened. Observer and date must be recorded.");
y = table(y, ["Observation", "Yes / No / N/A", "Note"], [
  ["Opening balances physically verified and signed off", "[    ]", ""],
  ["Receipt posted with supplier and challan reference", "[    ]", ""],
  ["Indent approved by an officer other than the raiser", "[    ]", ""],
  ["Issued quantity within approved and available quantity", "[    ]", ""],
  ["Transfer dispatch debits source; receipt credits destination", "[    ]", ""],
  ["Ledger entry created for every movement", "[    ]", ""],
  ["Low-stock item appeared on the watchlist before shortage", "[    ]", ""],
  ["Stock-position report downloaded in under two minutes", "[    ]", ""],
  ["Sensitive action traceable to a named user", "[    ]", ""],
  ["User asked for help completing the task", "[    ]", ""],
], { 0: { cellWidth: 300 }, 1: { cellWidth: 90 }, 2: { cellWidth: "auto" } }, 8);
y = h2("How to turn genuine feedback into application evidence", y);
y = bullets([
  "Ask a faculty mentor, a storekeeper you know, or a DPS officer for 15-20 minutes with the live URL. Show the receipt -> indent -> approval -> issue -> transfer path.",
  "Use the feedback form above; let the reviewer write their own comments and sign it. Scan/save it as a PDF.",
  "Send me the signed PDF and I will add it to the application's supporting material with the reviewer's name and date.",
  "Never fill in the form on someone's behalf or claim a department pilot that did not happen - that would be the fastest way to lose credibility if judged.",
], y, 8.5);

/* 7. Outreach */
y = page("Official contacts and a ready-to-send request", "07 / Outreach");
y = body("Public contacts from the Directorate of Printing & Stationery, Assam, 'Contact Us' page (dpns.assam.gov.in/contact-us; page last updated 20 November 2026):", y, { size: 8.8, after: 8 });
y = table(y, ["Name / role", "Contact"], [
  ["Kushal Konwar, Deputy Director, DPS Guwahati-21", "81349 90173  |  kushalkonwar74@gmail.com"],
  ["Emily Baruah, ACS, Joint Secretary (Directorate at Guwahati-21)", "emily.acs@assam.gov.in"],
  ["Miranda Das, ACS, Joint Secretary, Dispur", "miranda.das@gov.in"],
  ["Kumar Padmapani Bora, IRS, Commissioner & Secretary", "0361-2237282  |  bora.padmapani@gov.in"],
  ["DPS general office, Bamunimaidam, Guwahati-21", "0361-2550796 / 0361-2550517  |  assamgovtpress@gmail.com"],
], { 0: { cellWidth: 255 }, 1: { cellWidth: "auto" } }, 7.8);
y = h2("Short request you can send (email or WhatsApp)", y);
y = body("Subject: NESFIC-D-39 - request for 15-minute feedback on a store register prototype", y, { size: 8.8, bold: true, after: 6 });
y = body("Sir/Madam, I am a student applicant for NESFIC 2026 challenge NESFIC-D-39 (under challenge NESFIC-D-39). We have built a working prototype for item-wise receipts, indents, approvals, issues, store transfers, ledger, reports and audit at " + LIVE + ". As per the challenge FAQ, pilot sites and access are provided to selected teams; we are therefore not requesting site access or claiming a pilot. Could you kindly spare 15 minutes to look at the demo and tell us whether the workflow matches your store registers? Even two or three points of feedback would help us improve the proposal honestly. Thank you.", y, { size: 8.4, after: 8 });
y = h2("A faster, lower-risk alternative", y);
y = bullets([
  "Ask a college faculty member or a domain teacher to review the live demo for 15 minutes and sign the feedback form on page 4.",
  "Label it clearly as an academic/domain review - not a DPS pilot. That is honest, achievable this week, and still adds a real reviewer to the evidence.",
], y, 8.5);

/* headers */
const n = doc.internal.getNumberOfPages();
for (let i = 2; i <= n; i++) {
  doc.setPage(i);
  doc.setDrawColor(...LINE);
  doc.line(M, 28, W - M, 28);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text("PressStock  /  " + APP + "  /  Field Validation Plan", M, 20);
  doc.text("Application-stage plan - no field results claimed", W - M, 20, { align: "right" });
  doc.line(M, H - 30, W - M, H - 30);
  doc.text("PressStock  |  NESFIC-D-39", M, H - 18);
  doc.text("Page " + (i - 1) + " of " + (n - 1), W - M, H - 18, { align: "right" });
}
doc.save(OUT);
console.log("Wrote " + OUT + " (" + pages + " pages)");
