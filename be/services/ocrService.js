const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const AppError = require('../utils/AppError');

/**
 * Extracts key invoice data from an image buffer
 * @param {Buffer} imageBuffer 
 * @returns {Promise<Object>} Extracted data
 */
exports.extractInvoiceData = async (imageBuffer) => {
    let worker = null;
    try {
        // Optimize image before OCR to reduce memory usage and improve accuracy
        // 1. Resize to max width 2000px (sufficient for OCR)
        // 2. Convert to grayscale (creates high contrast for text)
        // 3. Normalize allows better feature extraction
        const optimizedBuffer = await sharp(imageBuffer)
            .resize(2000, null, { withoutEnlargement: true })
            .grayscale()
            .normalize()
            .toBuffer();

        // Create a worker for each request to ensure memory is freed
        worker = await Tesseract.createWorker('fra+eng');

        const { data: { text } } = await worker.recognize(optimizedBuffer);

        // Terminate worker immediately to free memory
        await worker.terminate();
        worker = null;

        return this.parseInvoiceText(text);
    } catch (error) {
        console.error('OCR Error:', error);
        // Ensure worker is terminated if it exists
        if (worker) {
            try { await worker.terminate(); } catch (e) { console.error('Error terminating worker:', e); }
        }
        throw new AppError('Failed to process invoice image with OCR', 500);
    }
};

/**
 * Helper to parse raw text into invoice fields using Regex
 * @param {string} text 
 */
exports.parseInvoiceText = (text) => {
    const lines = text.split('\n');
    let data = {
        supplierName: '',
        date: '',
        amount: '',
        reference: '',
        matriculeFiscale: ''
    };

    // 1. Try to find Matricule Fiscale (Tunisian format: 0000000X/A/M/000 or similar)
    const mfRegex = /\d{7,10}\s?[A-Z]\s?[A-Z]?\s?[A-Z]?\s?\d{3}/i;
    const mfMatch = text.match(mfRegex);
    if (mfMatch) data.matriculeFiscale = mfMatch[0].trim();

    // 2. Try to find Amount (looking for "Total", "Net", "TTC", etc followed by numbers)
    const amountRegex = /(total|ttc|net|payer|montant)\s*[:=]?\s*(\d+[\s,.]\d{3})/i;
    const amountMatch = text.match(amountRegex);
    if (amountMatch) {
        // Clear spaces and normalize decimals
        data.amount = amountMatch[2].replace(/\s/g, '').replace(',', '.');
    }

    // 3. Try to find Date (DD/MM/YYYY or similar)
    const dateRegex = /(\d{2})[\/\-\.](\d{2})[\/\-\.](\d{4})/;
    const dateMatch = text.match(dateRegex);
    if (dateMatch) data.date = dateMatch[0];

    // 4. Reference (looks for "INV", "Facture", "N°", etc)
    const refRegex = /(facture|inv|n°|numéro)\s*[:=]?\s*([A-Z0-9\-\/]+)/i;
    const refMatch = text.match(refRegex);
    if (refMatch) data.reference = refMatch[2].trim();

    // 5. Supplier Name (usually first non-empty lines)
    const filteredLines = lines.map(l => l.trim()).filter(l => l.length > 5 && !l.includes(':'));
    if (filteredLines.length > 0) {
        data.supplierName = filteredLines[0];
    }

    return data;
};
