const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const VAT_RATE = parseFloat(process.env.VAT_RATE || '0.12');

/**
 * Pre-process the image (grayscale + normalize + upscale a bit) to improve
 * OCR accuracy on typical thermal-printer receipt photos.
 */
async function preprocessImage(inputPath) {
  const processedPath = inputPath.replace(/(\.\w+)$/, '_proc$1');
  await sharp(inputPath)
    .rotate() // auto-orient using EXIF
    .resize({ width: 1600, withoutEnlargement: false })
    .grayscale()
    .normalize()
    .sharpen()
    .toFile(processedPath);
  return processedPath;
}

/**
 * Runs Tesseract OCR on an image and returns the raw extracted text.
 */
async function runOCR(imagePath) {
  let processedPath;
  try {
    processedPath = await preprocessImage(imagePath);
    const {
      data: { text },
    } = await Tesseract.recognize(processedPath, 'eng', {
      // logger: (m) => console.log(m), // uncomment for verbose progress
    });
    return text;
  } finally {
    if (processedPath && fs.existsSync(processedPath)) {
      fs.unlink(processedPath, () => {});
    }
  }
}

/**
 * Attempts to find the store name: usually one of the first few non-empty
 * lines of the receipt, in ALL CAPS or Title Case, and not a pure number/date.
 */
function extractStoreName(lines) {
  const skipPatterns = [
    /^\d+$/,
    /^(receipt|invoice|official receipt|or#|tin|address|tel|date|time)/i,
    /^[\d\s\-\/:.,]+$/,
  ];

  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const line = lines[i].trim();
    if (line.length < 3) continue;
    if (skipPatterns.some((p) => p.test(line))) continue;
    return line;
  }
  return 'Unknown Store';
}

/**
 * Finds a date in common receipt formats: MM/DD/YYYY, DD/MM/YYYY,
 * YYYY-MM-DD, or "Jan 5, 2026" style.
 */
function extractDate(text) {
  const patterns = [
    // 2026-01-05 or 2026/01/05
    /\b(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})\b/,
    // 01/05/2026 or 01-05-26
    /\b(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})\b/,
    // Jan 5, 2026 / January 5 2026
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;

    let date;
    if (pattern === patterns[0]) {
      date = new Date(`${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`);
    } else if (pattern === patterns[1]) {
      let [, mm, dd, yy] = match;
      if (yy.length === 2) yy = `20${yy}`;
      date = new Date(`${yy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`);
    } else {
      date = new Date(match[0]);
    }

    if (date && !isNaN(date.getTime())) return date;
  }

  return new Date(); // fallback: today
}

/**
 * Parses a monetary value like "1,234.56" or "P 1234.56" into a float.
 */
function parseAmount(str) {
  const cleaned = str.replace(/[^\d.]/g, '');
  const value = parseFloat(cleaned);
  return isNaN(value) ? 0 : value;
}

/**
 * Finds the total amount. Looks for lines containing "TOTAL" (but not
 * "SUBTOTAL" alone, unless nothing else found), and picks the largest
 * plausible amount, since totals are usually the largest figure and appear
 * near the bottom of the receipt.
 */
function extractTotal(lines) {
  const totalLineRegex = /\btotal\b(?!.*sub)/i;
  const amountRegex = /(\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+\.\d{2})/;

  let candidates = [];

  lines.forEach((line) => {
    if (totalLineRegex.test(line)) {
      const match = line.match(amountRegex);
      if (match) candidates.push(parseAmount(match[1]));
    }
  });

  if (candidates.length > 0) {
    // "Amount Due" / "Total" usually the last & largest such line
    return Math.max(...candidates);
  }

  // Fallback: grab the largest currency-like number anywhere in the receipt
  const allAmounts = [];
  lines.forEach((line) => {
    const matches = line.match(new RegExp(amountRegex, 'g'));
    if (matches) matches.forEach((m) => allAmounts.push(parseAmount(m)));
  });

  return allAmounts.length ? Math.max(...allAmounts) : 0;
}

/**
 * Tries to find an explicitly printed VAT amount / VATable sales line.
 * Falls back to computing them from the total assuming the total is
 * VAT-inclusive (standard for PH-style receipts): 
 *   vatableSales = total / (1 + VAT_RATE)
 *   vatAmount    = total - vatableSales
 */
function extractVatBreakdown(lines, total) {
  const amountRegex = /(\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+\.\d{2})/;
  let printedVat = null;
  let printedVatable = null;

  lines.forEach((line) => {
    const lower = line.toLowerCase();
    const match = line.match(amountRegex);
    if (!match) return;

    if (/vat\s*amt|vat\s*amount|^vat\b|12%\s*vat/.test(lower) && !/vatable|non.?vat/.test(lower)) {
      printedVat = parseAmount(match[1]);
    }
    if (/vatable\s*sales|net\s*of\s*vat/.test(lower)) {
      printedVatable = parseAmount(match[1]);
    }
  });

  if (printedVat !== null && printedVatable !== null) {
    return { vatAmount: printedVat, vatableSales: printedVatable };
  }

  if (printedVat !== null) {
    return { vatAmount: printedVat, vatableSales: +(total - printedVat).toFixed(2) };
  }

  // Compute from total, assuming VAT-inclusive pricing
  const vatableSales = +(total / (1 + VAT_RATE)).toFixed(2);
  const vatAmount = +(total - vatableSales).toFixed(2);
  return { vatableSales, vatAmount };
}

/**
 * Master parse function: takes raw OCR text and returns structured fields.
 */
function parseReceiptText(rawText) {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const storeName = extractStoreName(lines);
  const date = extractDate(rawText);
  const totalAmount = extractTotal(lines);
  const { vatableSales, vatAmount } = extractVatBreakdown(lines, totalAmount);

  return {
    storeName,
    date,
    totalAmount: +totalAmount.toFixed(2),
    vatableSales,
    vatAmount,
    vatRate: VAT_RATE,
    rawText,
  };
}

module.exports = { runOCR, parseReceiptText };
