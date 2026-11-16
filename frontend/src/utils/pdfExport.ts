// @ts-ignore
import jsPDF from 'jspdf';
// @ts-ignore
import autoTable from 'jspdf-autotable';

const BRAND: [number, number, number] = [99, 102, 241];

function addHeader(doc: any, title: string, sub?: string) {
  doc.setFillColor(...BRAND);
  doc.rect(0, 0, 297, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16); doc.setFont('helvetica', 'bold');
  doc.text('Design Flavor Coffee ERP', 12, 12);
  doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  doc.text('Premium Coffee Roasting — Addis Ababa, Ethiopia', 12, 20);
  doc.setFontSize(13); doc.setFont('helvetica', 'bold');
  doc.text(title, 285, 12, { align: 'right' });
  if (sub) { doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.text(sub, 285, 20, { align: 'right' }); }
  doc.setFontSize(8); doc.setTextColor(200, 200, 230);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 285, 26, { align: 'right' });
  doc.setTextColor(30, 30, 50);
}

function addFooter(doc: any) {
  const n = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFontSize(8); doc.setTextColor(150, 150, 170);
    doc.text(`Design Flavor Coffee ERP  ·  Confidential  ·  Page ${i} of ${n}`, 148, 205, { align: 'center' });
    doc.setDrawColor(...BRAND); doc.setLineWidth(0.3);
    doc.line(12, 202, 285, 202);
  }
}

export function exportOrdersPDF(orders: any[]) {
  const doc = new jsPDF({ orientation: 'landscape' });
  addHeader(doc, 'Sales Orders Report', `${orders.length} orders`);
  autoTable(doc, {
    startY: 34,
    head: [['Order #', 'Customer', 'Status', 'Amount (ETB)', 'Date']],
    body: orders.map(o => [
      o.orderNo ?? o.id?.slice(0, 8) ?? '—',
      o.customer?.name ?? '—',
      o.status ?? '—',
      Number(o.totalAmount ?? 0).toLocaleString(),
      o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—',
    ]),
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 245, 255] },
    styles: { fontSize: 9 },
  });
  addFooter(doc);
  doc.save(`orders-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportPaymentsPDF(payments: any[]) {
  const doc = new jsPDF({ orientation: 'landscape' });
  addHeader(doc, 'Payments & Receivables', `${payments.length} records`);
  autoTable(doc, {
    startY: 34,
    head: [['Invoice #', 'Customer', 'Total (ETB)', 'Paid', 'Balance', 'Status', 'Due Date']],
    body: payments.map(p => [
      p.invoiceNumber ?? p.id?.slice(0, 8) ?? '—',
      p.customer?.name ?? '—',
      Number(p.totalAmount ?? 0).toLocaleString(),
      Number(p.paidAmount ?? 0).toLocaleString(),
      (Number(p.totalAmount ?? 0) - Number(p.paidAmount ?? 0)).toLocaleString(),
      p.status ?? '—',
      p.dueDate ? new Date(p.dueDate).toLocaleDateString() : '—',
    ]),
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 245, 255] },
    styles: { fontSize: 9 },
  });
  addFooter(doc);
  doc.save(`payments-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportPayrollPDF(records: any[], period = '') {
  const doc = new jsPDF();
  addHeader(doc, 'Payroll Report', period);
  const total = records.reduce((s, r) => s + Number(r.netSalary ?? r.amount ?? 0), 0);
  autoTable(doc, {
    startY: 34,
    head: [['Employee', 'Role', 'Basic (ETB)', 'Allowances', 'Deductions', 'Net (ETB)']],
    body: records.map(r => [
      r.employee?.name ?? r.name ?? '—',
      r.employee?.role ?? r.role ?? '—',
      Number(r.basicSalary ?? r.amount ?? 0).toLocaleString(),
      Number(r.allowances ?? 0).toLocaleString(),
      Number(r.deductions ?? 0).toLocaleString(),
      Number(r.netSalary ?? r.amount ?? 0).toLocaleString(),
    ]),
    foot: [['', 'TOTAL', '', '', '', total.toLocaleString()]],
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [30, 30, 60], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 245, 255] },
    styles: { fontSize: 9 },
  });
  addFooter(doc);
  doc.save(`payroll-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportInventoryPDF(lots: any[]) {
  const doc = new jsPDF({ orientation: 'landscape' });
  addHeader(doc, 'Inventory Stock Report', `${lots.length} active lots`);
  const totalKg = lots.reduce((s, l) => s + Number(l.availableWeightKg ?? 0), 0);
  autoTable(doc, {
    startY: 34,
    head: [['Lot Number', 'Origin', 'Type', 'Available (kg)', 'Status', 'Created']],
    body: lots.map(l => [
      l.lotNumber ?? '—',
      l.origin?.name ?? '—',
      l.type ?? '—',
      Number(l.availableWeightKg ?? 0).toLocaleString(),
      l.isActive ? 'Active' : 'Inactive',
      l.createdAt ? new Date(l.createdAt).toLocaleDateString() : '—',
    ]),
    foot: [['', '', 'TOTAL', totalKg.toLocaleString(), '', '']],
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [30, 30, 60], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 245, 255] },
    styles: { fontSize: 9 },
  });
  addFooter(doc);
  doc.save(`inventory-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportQualityPDF(inspections: any[]) {
  const doc = new jsPDF({ orientation: 'landscape' });
  addHeader(doc, 'Quality Inspection Report', `${inspections.length} records`);
  autoTable(doc, {
    startY: 34,
    head: [['Ref #', 'Lot', 'Type', 'Grade', 'Moisture %', 'Defects', 'Result', 'Date']],
    body: inspections.map(i => [
      i.referenceNumber ?? i.id?.slice(0, 8) ?? '—',
      i.inventoryLot?.lotNumber ?? i.lotNumber ?? '—',
      i.type ?? '—',
      i.grade ?? '—',
      i.moistureContent ?? '—',
      i.defectCount ?? '—',
      i.passed ? 'PASS ✓' : 'FAIL ✗',
      i.createdAt ? new Date(i.createdAt).toLocaleDateString() : '—',
    ]),
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 245, 255] },
    styles: { fontSize: 9 },
  });
  addFooter(doc);
  doc.save(`quality-${new Date().toISOString().slice(0, 10)}.pdf`);
}
