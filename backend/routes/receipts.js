const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Receipt = require('../models/Receipt');
const { runOCR, parseReceiptText } = require('../utils/ocrParser');
const { detectCategory } = require('../utils/categoryDetector');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Every receipt route requires a logged-in user; req.userId is used below
// to scope all reads/writes to that user's own data.
router.use(requireAuth);

// --- Multer storage config ---
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname) || '.jpg'}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed'));
    }
    cb(null, true);
  },
});

/**
 * POST /api/receipts/scan
 * Accepts an uploaded image, runs OCR + parsing + category detection,
 * and returns the EXTRACTED (not yet saved) fields so the user can review
 * and edit them before confirming the save.
 */
router.post('/scan', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

    const rawText = await runOCR(req.file.path);
    const parsed = parseReceiptText(rawText);
    const category = detectCategory(parsed.storeName, rawText);

    res.json({
      ...parsed,
      category,
      imagePath: `/uploads/${req.file.filename}`,
    });
  } catch (err) {
    console.error('Scan error:', err);
    res.status(500).json({ error: 'Failed to process receipt image', details: err.message });
  }
});

/**
 * POST /api/receipts
 * Saves a (possibly user-edited) receipt to the database.
 */
router.post('/', async (req, res) => {
  try {
    const {
      storeName,
      date,
      vatableSales,
      vatAmount,
      totalAmount,
      vatRate,
      category,
      rawText,
      imagePath,
      manuallyEdited,
    } = req.body;

    const receipt = await Receipt.create({
      userId: req.userId,
      storeName,
      date: date ? new Date(date) : new Date(),
      vatableSales,
      vatAmount,
      totalAmount,
      vatRate,
      category,
      rawText,
      imagePath,
      manuallyEdited: !!manuallyEdited,
    });

    res.status(201).json(receipt);
  } catch (err) {
    console.error('Save error:', err);
    res.status(400).json({ error: 'Failed to save receipt', details: err.message });
  }
});

/**
 * GET /api/receipts
 * List receipts, optionally filtered by date range and/or category.
 * Query params: from, to (ISO dates), category, limit, page
 */
router.get('/', async (req, res) => {
  try {
    const { from, to, category, limit = 50, page = 1 } = req.query;
    const query = { userId: req.userId };

    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }
    if (category) query.category = category;

    const receipts = await Receipt.find(query)
      .sort({ date: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Receipt.countDocuments(query);

    res.json({ receipts, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch receipts', details: err.message });
  }
});

/** GET /api/receipts/:id */
router.get('/:id', async (req, res) => {
  try {
    const receipt = await Receipt.findOne({ _id: req.params.id, userId: req.userId });
    if (!receipt) return res.status(404).json({ error: 'Receipt not found' });
    res.json(receipt);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch receipt', details: err.message });
  }
});

/** PUT /api/receipts/:id — edit a receipt's fields */
router.put('/:id', async (req, res) => {
  try {
    const updates = { ...req.body, manuallyEdited: true };
    delete updates._id;
    delete updates.userId; // never allow reassigning ownership via body

    const receipt = await Receipt.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      updates,
      { new: true, runValidators: true }
    );
    if (!receipt) return res.status(404).json({ error: 'Receipt not found' });
    res.json(receipt);
  } catch (err) {
    res.status(400).json({ error: 'Failed to update receipt', details: err.message });
  }
});

/** DELETE /api/receipts/:id */
router.delete('/:id', async (req, res) => {
  try {
    const receipt = await Receipt.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!receipt) return res.status(404).json({ error: 'Receipt not found' });

    if (receipt.imagePath) {
      const imgFile = path.join(__dirname, '..', receipt.imagePath);
      if (fs.existsSync(imgFile)) fs.unlink(imgFile, () => {});
    }
    res.json({ message: 'Receipt deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete receipt', details: err.message });
  }
});

module.exports = router;
