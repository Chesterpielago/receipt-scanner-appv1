const express = require('express');
const ExcelJS = require('exceljs');
const Receipt = require('../models/Receipt');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

/**
 * GET /api/export/excel?from=YYYY-MM-DD&to=YYYY-MM-DD&category=Groceries
 * Streams an .xlsx workbook of matching receipts, with a summary sheet.
 */
router.get('/excel', async (req, res) => {
  try {
    const { from, to, category } = req.query;
    const query = { userId: req.userId };
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(`${to}T23:59:59.999Z`);
    }
    if (category) query.category = category;

    const receipts = await Receipt.find(query).sort({ date: 1 });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Receipt Scanner App';
    workbook.created = new Date();

    // --- Sheet 1: Receipts detail ---
    const sheet = workbook.addWorksheet('Receipts');
    sheet.columns = [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Store Name', key: 'storeName', width: 28 },
      { header: 'Category', key: 'category', width: 20 },
      { header: 'Vatable Sales', key: 'vatableSales', width: 16 },
      { header: 'VAT (12%)', key: 'vatAmount', width: 14 },
      { header: 'Total Amount', key: 'totalAmount', width: 16 },
    ];
    sheet.getRow(1).font = { bold: true };

    receipts.forEach((r) => {
      sheet.addRow({
        date: r.date.toISOString().slice(0, 10),
        storeName: r.storeName,
        category: r.category,
        vatableSales: r.vatableSales,
        vatAmount: r.vatAmount,
        totalAmount: r.totalAmount,
      });
    });

    ['vatableSales', 'vatAmount', 'totalAmount'].forEach((key) => {
      sheet.getColumn(key).numFmt = '#,##0.00';
    });

    // Totals row
    const totalRowIdx = receipts.length + 2;
    sheet.getCell(`A${totalRowIdx}`).value = 'TOTAL';
    sheet.getCell(`A${totalRowIdx}`).font = { bold: true };
    ['vatableSales', 'vatAmount', 'totalAmount'].forEach((key) => {
      const col = sheet.getColumn(key).letter;
      sheet.getCell(`${col}${totalRowIdx}`).value = {
        formula: `SUM(${col}2:${col}${receipts.length + 1})`,
      };
      sheet.getCell(`${col}${totalRowIdx}`).font = { bold: true };
      sheet.getCell(`${col}${totalRowIdx}`).numFmt = '#,##0.00';
    });

    // --- Sheet 2: Category summary ---
    const summarySheet = workbook.addWorksheet('Category Summary');
    summarySheet.columns = [
      { header: 'Category', key: 'category', width: 24 },
      { header: 'Total Amount', key: 'total', width: 16 },
      { header: '# Receipts', key: 'count', width: 12 },
    ];
    summarySheet.getRow(1).font = { bold: true };

    const categoryMap = {};
    receipts.forEach((r) => {
      if (!categoryMap[r.category]) categoryMap[r.category] = { total: 0, count: 0 };
      categoryMap[r.category].total += r.totalAmount;
      categoryMap[r.category].count += 1;
    });
    Object.entries(categoryMap).forEach(([cat, data]) => {
      summarySheet.addRow({ category: cat, total: +data.total.toFixed(2), count: data.count });
    });
    summarySheet.getColumn('total').numFmt = '#,##0.00';

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=receipts_export_${Date.now()}.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Failed to export Excel file', details: err.message });
  }
});

module.exports = router;
