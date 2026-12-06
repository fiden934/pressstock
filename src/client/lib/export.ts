import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { downloadBlob, toCsv } from "./utils";

export interface ExportOptions {
  title: string;
  subtitle?: string;
  meta?: string[];
  columns: string[];
  rows: (string | number)[][];
  filename: string;
  orientation?: "portrait" | "landscape";
  columnStyles?: Record<number, { halign?: "left" | "center" | "right"; cellWidth?: number | "auto" | "wrap" }>;
}

export function exportPdf({
  title,
  subtitle,
  meta = [],
  columns,
  rows,
  filename,
  orientation = "landscape",
  columnStyles,
}: ExportOptions) {
  const doc = new jsPDF({ orientation, unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;

  doc.setFillColor(18, 58, 53);
  doc.rect(0, 0, pageWidth, 54, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("GOVERNMENT OF ASSAM", margin, 22);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Directorate of Printing & Stationery · Guwahati", margin, 36);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("PressStock", pageWidth - margin, 22, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("Digital Store & Movement Register", pageWidth - margin, 35, { align: "right" });
  doc.text("NESFIC-D-39", pageWidth - margin, 46, { align: "right" });

  let y = 78;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(title, margin, y);
  y += 15;

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(subtitle, margin, y);
    y += 12;
  }

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  for (const line of meta) {
    doc.text(line, margin, y);
    y += 10;
  }

  y += 4;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    head: [columns],
    body: rows.length ? rows.map((r) => r.map((c) => String(c ?? ""))) : [columns.map(() => "—")],
    margin: { left: margin, right: margin },
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      cellPadding: 3.5,
      textColor: [51, 65, 85],
      lineColor: [241, 245, 249],
      lineWidth: 0.5,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [18, 58, 53],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      cellPadding: 4,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: columnStyles as never,
    didDrawPage: () => {
      const page = doc.getCurrentPageInfo().pageNumber;
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(`Generated ${new Date().toLocaleString("en-IN")} · PressStock prototype`, margin, pageHeight - 18);
      doc.text(`Page ${page}`, pageWidth - margin, pageHeight - 18, { align: "right" });
    },
  });

  doc.save(filename);
}

export function exportCsv(filename: string, columns: string[], rows: (string | number)[][]) {
  const content = toCsv([columns, ...rows]);
  downloadBlob(`\ufeff${content}`, filename, "text/csv;charset=utf-8");
}
