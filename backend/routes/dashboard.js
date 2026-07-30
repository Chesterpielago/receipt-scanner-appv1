const express = require('express');
const Receipt = require('../models/Receipt');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

/**
 * GET /api/dashboard/daily?date=YYYY-MM-DD
 * Returns all receipts for a given day plus totals.
 */
router.get('/daily', async (req, res) => {
  try {
    const dateStr = req.query.date || new Date().toISOString().slice(0, 10);
    const start = new Date(`${dateStr}T00:00:00.000Z`);
    const end = new Date(`${dateStr}T23:59:59.999Z`);

    const receipts = await Receipt.find({
      userId: req.userId,
      date: { $gte: start, $lte: end },
    }).sort({ date: -1 });

    const totals = receipts.reduce(
      (acc, r) => {
        acc.total += r.totalAmount;
        acc.vat += r.vatAmount;
        acc.vatableSales += r.vatableSales;
        return acc;
      },
      { total: 0, vat: 0, vatableSales: 0 }
    );

    res.json({
      date: dateStr,
      count: receipts.length,
      totals: {
        total: +totals.total.toFixed(2),
        vat: +totals.vat.toFixed(2),
        vatableSales: +totals.vatableSales.toFixed(2),
      },
      receipts,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch daily dashboard', details: err.message });
  }
});

/**
 * GET /api/dashboard/monthly?year=2026&month=7
 * Returns the monthly total plus a day-by-day breakdown (for bar charts)
 * and a category breakdown (for pie charts).
 */
router.get('/monthly', async (req, res) => {
  try {
    const now = new Date();
    const year = parseInt(req.query.year) || now.getFullYear();
    const month = parseInt(req.query.month) || now.getMonth() + 1; // 1-12

    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const receipts = await Receipt.find({
      userId: req.userId,
      date: { $gte: start, $lte: end },
    });

    const monthlyTotal = receipts.reduce((sum, r) => sum + r.totalAmount, 0);
    const monthlyVat = receipts.reduce((sum, r) => sum + r.vatAmount, 0);

    // Daily breakdown
    const dailyMap = {};
    receipts.forEach((r) => {
      const day = r.date.toISOString().slice(0, 10);
      dailyMap[day] = (dailyMap[day] || 0) + r.totalAmount;
    });
    const dailyBreakdown = Object.entries(dailyMap)
      .map(([day, total]) => ({ day, total: +total.toFixed(2) }))
      .sort((a, b) => a.day.localeCompare(b.day));

    // Category breakdown
    const categoryMap = {};
    receipts.forEach((r) => {
      categoryMap[r.category] = (categoryMap[r.category] || 0) + r.totalAmount;
    });
    const categoryBreakdown = Object.entries(categoryMap)
      .map(([category, total]) => ({ category, total: +total.toFixed(2) }))
      .sort((a, b) => b.total - a.total);

    res.json({
      year,
      month,
      count: receipts.length,
      monthlyTotal: +monthlyTotal.toFixed(2),
      monthlyVat: +monthlyVat.toFixed(2),
      dailyBreakdown,
      categoryBreakdown,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch monthly dashboard', details: err.message });
  }
});

/**
 * GET /api/dashboard/summary
 * Quick combined snapshot used by the Home screen: today's total + this
 * month's total, in one call.
 */
router.get('/summary', async (req, res) => {
  try {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const dayStart = new Date(`${todayStr}T00:00:00.000Z`);
    const dayEnd = new Date(`${todayStr}T23:59:59.999Z`);

    const monthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    const monthEnd = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999));

    const [todayReceipts, monthReceipts] = await Promise.all([
      Receipt.find({ userId: req.userId, date: { $gte: dayStart, $lte: dayEnd } }),
      Receipt.find({ userId: req.userId, date: { $gte: monthStart, $lte: monthEnd } }),
    ]);

    const todayTotal = todayReceipts.reduce((s, r) => s + r.totalAmount, 0);
    const monthTotal = monthReceipts.reduce((s, r) => s + r.totalAmount, 0);

    res.json({
      today: { date: todayStr, total: +todayTotal.toFixed(2), count: todayReceipts.length },
      month: { total: +monthTotal.toFixed(2), count: monthReceipts.length },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch summary', details: err.message });
  }
});

module.exports = router;
