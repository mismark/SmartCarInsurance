const PDFDocument = require('pdfkit');

/**
 * Generates a vehicle damage assessment report PDF (FR-055).
 */
const generateAssessmentDocument = (assessment, claim, vehicle, assessor) => {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  // Header
  doc.fontSize(20).fillColor('#1e3a8a').text('SmartCar Insure', { align: 'center' });
  doc.fontSize(10).fillColor('#666').text('Vehicle Damage Assessment Report', { align: 'center' });
  doc.moveDown(0.5);
  doc.moveTo(50, doc.y).lineTo(545, doc.y).lineWidth(1).strokeColor('#1e3a8a').stroke();
  doc.moveDown(1);

  // Assessment reference
  doc.fontSize(13).fillColor('#111').text(`Assessment Report`, { align: 'center' });
  doc.fontSize(10).fillColor('#666').text(`Claim: ${claim?.claimNumber || '—'} | Date: ${assessment.assessmentDate ? new Date(assessment.assessmentDate).toLocaleDateString() : '—'}`, { align: 'center' });
  doc.moveDown(1);

  // Vehicle info
  doc.fontSize(12).fillColor('#111').text('Vehicle Information');
  doc.moveDown(0.3);
  [
    ['Registration', vehicle?.registrationNumber || '—'],
    ['Make / Model', `${vehicle?.manufacturer || ''} ${vehicle?.model || ''}`.trim()],
    ['Year', String(vehicle?.year || '—')],
    ['Type', vehicle?.vehicleType || '—'],
    ['Estimated Value', `ETB ${Number(vehicle?.estimatedValue || 0).toLocaleString()}`],
  ].forEach(([k, v]) => {
    doc.fontSize(10).fillColor('#666').text(k, 50, doc.y, { continued: true, width: 200 });
    doc.fillColor('#111').text(String(v), { align: 'right', width: 295 });
  });
  doc.moveDown(1);

  // Accident summary
  if (claim) {
    doc.fontSize(12).fillColor('#111').text('Accident Summary');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#666').text('Date:', 50, doc.y, { continued: true, width: 200 });
    doc.fillColor('#111').text(claim.accidentDate ? new Date(claim.accidentDate).toLocaleDateString() : '—', { align: 'right', width: 295 });
    doc.fontSize(10).fillColor('#666').text('Location:', 50, doc.y, { continued: true, width: 200 });
    doc.fillColor('#111').text(claim.accidentLocation || '—', { align: 'right', width: 295 });
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#666').text('Description:');
    doc.fontSize(10).fillColor('#111').text(claim.accidentDescription || '—', { indent: 10 });
    doc.moveDown(1);
  }

  // Damaged components table
  doc.fontSize(12).fillColor('#111').text('Damaged Components');
  doc.moveDown(0.5);

  if (assessment.damagedComponents?.length > 0) {
    // Table header
    const colWidths = [170, 80, 110, 80];
    const headers = ['Component', 'Severity', 'Est. Repair (ETB)', 'Source'];
    let x = 50;
    doc.fontSize(9).fillColor('#fff');
    headers.forEach((h, i) => {
      doc.rect(x, doc.y, colWidths[i], 18).fill('#1e3a8a');
      doc.fillColor('#fff').text(h, x + 4, doc.y - 14, { width: colWidths[i] - 8 });
      x += colWidths[i];
    });
    doc.moveDown(0.3);

    // Table rows
    assessment.damagedComponents.forEach((comp, idx) => {
      const rowY = doc.y;
      x = 50;
      const bg = idx % 2 === 0 ? '#f8fafc' : '#ffffff';
      doc.rect(50, rowY, 540, 18).fill(bg);
      doc.fillColor('#111').fontSize(9);
      const vals = [
        comp.component || '—',
        (comp.severity || '—').replace('_', ' '),
        Number(comp.estimatedRepairCost || 0).toLocaleString(),
        comp.aiDetected && !comp.assessorConfirmed ? 'AI (unconfirmed)' : comp.aiDetected ? 'AI + Assessor' : 'Assessor',
      ];
      vals.forEach((v, i) => {
        doc.text(String(v), x + 4, rowY + 4, { width: colWidths[i] - 8 });
        x += colWidths[i];
      });
      doc.moveDown(0.3);
    });
    doc.moveDown(0.5);
  } else {
    doc.fontSize(10).fillColor('#666').text('No damaged components recorded.', { indent: 10 });
    doc.moveDown(0.5);
  }

  // Totals
  doc.moveTo(50, doc.y).lineTo(545, doc.y).lineWidth(0.5).strokeColor('#ccc').stroke();
  doc.moveDown(0.5);
  doc.fontSize(11).fillColor('#111').text('Total Estimated Repair Cost:', 50, doc.y, { continued: true, width: 350 });
  doc.fontSize(13).fillColor('#1e3a8a').text(
    `ETB ${Number(assessment.totalEstimatedRepairCost || 0).toLocaleString()}`,
    { align: 'right', width: 145 }
  );
  doc.moveDown(1);

  // Recommendation
  if (assessment.recommendedAction) {
    doc.fontSize(12).fillColor('#111').text('Recommended Action');
    doc.moveDown(0.3);
    doc.fontSize(11).fillColor('#1e3a8a')
      .text((assessment.recommendedAction || '').replace(/_/g, ' ').toUpperCase(), { indent: 10 });
    doc.moveDown(0.5);
  }

  // Assessor notes
  if (assessment.assessorNotes) {
    doc.fontSize(12).fillColor('#111').text('Assessor Notes');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#555').text(assessment.assessorNotes, { indent: 10 });
    doc.moveDown(1);
  }

  // Assessor signature block
  doc.moveTo(50, doc.y).lineTo(545, doc.y).lineWidth(0.5).strokeColor('#ccc').stroke();
  doc.moveDown(0.5);
  doc.fontSize(10).fillColor('#111')
    .text(`Assessor: ${assessor?.firstName || ''} ${assessor?.lastName || ''}`.trim());
  doc.fontSize(10).fillColor('#666')
    .text(`Report Status: ${assessment.status?.toUpperCase() || 'DRAFT'}`);
  doc.fontSize(10).fillColor('#666')
    .text(`Generated: ${new Date().toLocaleString()}`);
  doc.moveDown(0.5);

  // Footer disclaimer
  doc.fontSize(8).fillColor('#999').text(
    'This assessment report is prepared by an authorized SmartCar Insure vehicle assessor. ' +
    'AI-detected findings have been reviewed and confirmed by the assessor where indicated.',
    { align: 'center' }
  );

  return doc;
};

module.exports = { generateAssessmentDocument };
