const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const pdfParse = require('pdf-parse');
const AppError = require('../utils/AppError');

/**
 * Extracts key invoice data from an image buffer
 * @param {Buffer} imageBuffer
 * @param {string} mimetype // Added mimetype parameter
 * @returns {Promise<Object>} Extracted data
 */
exports.extractInvoiceData = async (imageBuffer, mimetype) => {
    try {
        let text = '';

        // Handle PDF files directly using pdf-parse
        if (mimetype === 'application/pdf') {
            try {
                const pdfData = await pdfParse(imageBuffer);
                text = pdfData.text;
            } catch (pdfError) {
                console.error('PDF Parse Error:', pdfError);
                throw new AppError(`Failed to parse PDF: ${pdfError.message}. Ensure it is not password protected or corrupted.`, 400);
            }

            if (!text || text.trim().length < 10) {
                throw new AppError('This PDF has no readable text (it might be a scanned image). Please upload a structured PDF or a JPG/PNG image.', 400);
            }
        } else {
            // Handle Images (JPG, PNG) using Tesseract
            const optimizedBuffer = await sharp(imageBuffer)
                .resize(2000, null, { withoutEnlargement: true })
                .grayscale()
                .normalize()
                .toBuffer();

            let worker = null;
            try {
                worker = await Tesseract.createWorker('fra+eng');
                const result = await worker.recognize(optimizedBuffer);
                text = result.data.text;
                await worker.terminate();
            } catch (err) {
                if (worker) await worker.terminate();
                throw err;
            }
        }

        return this.parseInvoiceText(text);
    } catch (error) {
        console.error('OCR Error:', error);
        if (error.isOperational) throw error;
        throw new AppError('OCR Processing Failed. If the problem persists, try a different file format.', 500);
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

    // Clean text for better regex matching
    const cleanText = text.replace(/\s+/g, ' ');

    // 1. Matricule Fiscale
    // Supports: "1234567/A/M/000", "1770795P", "Identifiant: 1218909A"
    const mfRegex = /(\b\d{7,8}[A-Z]?\b)|(\d{7,9}\/[A-Z]\/[A-Z]\/\d{3})/i;
    // We prioritize patterns that look like our typical suppliers
    const mfMatch = text.match(mfRegex);
    if (mfMatch) data.matriculeFiscale = mfMatch[0].trim();

    // 2. Amount (Looks for "Total", "Net", "Montant Total", "Montant de la retenue")
    // Prioritize "Total TTC" or "Total Payer" or "Montant Total"
    const amountRegex = /(total\s*ttc|net\s*à\s*payer|montant\s*total|net\s*servi|montant\s*de\s*la\s*retenue)\s*[:=]?\s*(\d{1,3}(?:[\s,.]\d{3})*[\.,]\d{3})/i;
    const amountMatch = cleanText.match(amountRegex);
    if (amountMatch) {
        // Normalize: remove spaces, replace , with . if it's a decimal separator
        let rawAmount = amountMatch[2].replace(/\s/g, '');
        // Heuristic: if comma is close to end (3 digits), it's decimal
        if (rawAmount.includes(',') && rawAmount.indexOf(',') === rawAmount.length - 4) {
            rawAmount = rawAmount.replace(',', '.');
        }
        data.amount = rawAmount;
    } else {
        // Fallback simple amount search
        const simpleAmountRegex = /(total|ttc|net|payer)\s*[:=]?\s*(\d+[\.,]\d{3})/i;
        const simpleMatch = cleanText.match(simpleAmountRegex);
        if (simpleMatch) data.amount = simpleMatch[2].replace(',', '.');
    }

    // 3. Date (DD/MM/YYYY)
    const dateRegex = /(\d{2})[\/\-\.](\d{2})[\/\-\.](\d{4})/;
    const dateMatch = text.match(dateRegex);
    if (dateMatch) data.date = dateMatch[0];

    // 4. Reference
    const refRegex = /(facture|inv|n°|numéro|référence|ref)\s*[:=]?\s*([A-Z0-9\-\/]+)/i;
    const refMatch = text.match(refRegex);
    if (refMatch) data.reference = refMatch[2].trim();

    // 5. Supplier Name (First non-empty line that isn't a label)
    // improved heuristic: filter out common header words
    const stopWords = ['république', 'ministère', 'tunisienne', 'certificat', 'duplicata', 'facture', 'inv'];
    for (let line of lines) {
        let l = line.trim();
        if (l.length > 3 && !l.includes(':') && !/\d/.test(l)) {
            const isStop = stopWords.some(sw => l.toLowerCase().includes(sw));
            if (!isStop) {
                data.supplierName = l;
                break;
            }
        }
    }

    return data;
};
