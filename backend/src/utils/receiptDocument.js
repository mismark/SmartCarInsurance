const PDFDocument = require('pdfkit');

/**
 * Generates a payment receipt PDF (FR-035).
 * Returns the PDFDocument so the caller can pipe it to the response.
 */
const generateReceiptDocument = (payment, customer, policy) => {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  // Header
  doc.fontSize(20).fillColor('#1e3a8a').text('SmartCar Insure', { align: 'center' });
  doc.fontSize(10).fillColor('#666').text('Official Payment Receipt', { align: 'center' });
  doc.moveDown(0.5);
  doc.moveTo(50, doc.y).lineTo(545, doc.y).lineWidth(1).strokeColor('#1e3a8a').stroke();
  doc.moveDown(1);

  // Receipt number banner
  doc.fontSize(14).fillColor('#111')
    .text(`Receipt No: ${payment.receiptNumber || payment.transactionReference}`, { align: 'center' });
  doc.moveDown(1);

  // Payment details
  doc.fontSize(12).fillColor('#111').text('Payment Details');
  doc.moveDown(0.3);

  const rows = [
    ['Transaction Reference', payment.transactionReference || '—'],
    ['Receipt Number',        payment.receiptNumber || '—'],
    ['Payment Date',          payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString() : '—'],
    ['Payment Method',        (payment.paymentMethod || '—').replace(/_/g, ' ')],
    ['Amount',                `ETB ${Number(payment.amount || 0).toLocaleString('en-ET', { minimumFractionDigits: 2 })}`],
    ['Status',                (payment.status || '').toUpperCase()],
    ['Type',                  (payment.paymentType || 'premium').replace(/_/g, ' ')],
  ];

  rows.forEach(([k, v]) => {
    doc.fontSize(10).fillColor('#666').text(k, 50, doc.y, { continued: true, width: 200 });
    doc.fillColor('#111').text(String(v), { align: 'right', width: 295 });
  });
  doc.moveDown(1);

  // Customer details
  doc.fontSize(12).fillColor('#111').text('Customer');
  doc.moveDown(0.3);
  [
    ['Name',  `${customer?.firstName || ''} ${customer?.lastName || ''}`.trim()],
    ['Email', customer?.email || '—'],
    ['Phone', customer?.phone || '—'],
  ].forEach(([k, v]) => {
    doc.fontSize(10).fillColor('#666').text(k, 50, doc.y, { continued: true, width: 200 });
    doc.fillColor('#111').text(String(v), { align: 'right', width: 295 });
  });
  doc.moveDown(1);

  // Policy reference if available
  if (policy) {
    doc.fontSize(12).fillColor('#111').text('Policy Reference');
    doc.moveDown(0.3);
    [
      ['Policy Number', policy.policyNumber || '—'],
      ['Product',       policy.product?.name || '—'],
    ].forEach(([k, v]) => {
      doc.fontSize(10).fillColor('#666').text(k, 50, doc.y, { continued: true, width: 200 });
      doc.fillColor('#111').text(String(v), { align: 'right', width: 295 });
    });
    doc.moveDown(1);
  }

  // Verified by
  if (payment.verifiedBy) {
    doc.fontSize(10).fillColor('#666')
      .text(`Verified by: ${payment.verifiedBy.firstName || ''} ${payment.verifiedBy.lastName || ''}`.trim());
    doc.fontSize(10).fillColor('#666')
      .text(`Verified on: ${payment.verifiedAt ? new Date(payment.verifiedAt).toLocaleDateString() : '—'}`);
    doc.moveDown(0.5);
  }

  // Footer
  doc.moveTo(50, doc.y).lineTo(545, doc.y).lineWidth(0.5).strokeColor('#ccc').stroke();
  doc.moveDown(0.5);
  doc.fontSize(8).fillColor('#999').text(
    'This receipt is an official record of payment to SmartCar Insure. Keep it for your records.',
    { align: 'center' }
  );

  return doc;
};

module.exports = { generateReceiptDocument };
