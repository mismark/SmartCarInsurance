const ExcelJS = require('exceljs');

/**
 * FR-101: Export report data to Excel (.xlsx).
 * Streams a workbook with one sheet per dataset.
 *
 * @param {Object} res - Express response
 * @param {string} fileName - download file name
 * @param {Array<{name: string, columns: [{header: string, key: string, width?: number}], rows: object[]}>} sheets
 */
const exportToExcel = async (res, fileName, sheets) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SmartCar Insure';
  workbook.created = new Date();

  for (const sheet of sheets) {
    const ws = workbook.addWorksheet(sheet.name);
    ws.columns = sheet.columns.map((c) => ({ header: c.header, key: c.key, width: c.width || 20 }));
    sheet.rows.forEach((row) => ws.addRow(row));

    // Style header row
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  await workbook.xlsx.write(res);
  res.end();
};

module.exports = { exportToExcel };
