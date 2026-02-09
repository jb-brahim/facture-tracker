const { GoogleGenerativeAI } = require("@google/generative-ai");
const AppError = require('../utils/AppError');

// Initialize Gemini
// Note: process.env.GEMINI_API_KEY might be undefined here if not set in environment
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "dummy_key_for_init");

/**
 * Extracts key invoice data from an image buffer or PDF using Gemini Flash
 * @param {Buffer} fileBuffer 
 * @param {string} mimetype 
 * @returns {Promise<Object>} Extracted data
 */
exports.extractInvoiceData = async (fileBuffer, mimetype) => {
    try {
        console.log(`[OCR Start] Processing file. Type: ${mimetype}, Size: ${fileBuffer.length} bytes`);

        if (!process.env.GEMINI_API_KEY) {
            console.error("GEMINI_API_KEY is missing in environment variables!");
            throw new AppError("Server configuration error: Missing AI API Key.", 500);
        }

        // Re-initialize with the actual key to be safe, though the global one should work if env is present
        const activeGenAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        // For Gemini, we can pass the buffer directly as inline data
        // Use 'gemini-1.5-flash' or 'gemini-pro-vision' (older)
        // Trying 'gemini-1.5-flash-latest' to ensure availability
        const model = activeGenAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });

        const prompt = `
            Analyze this invoice document and extract the following information into a pure JSON object.
            Do not include markdown formatting (like \`\`\`json). Just return the raw JSON.
            
            Fields to extract:
            - supplierName: The name of the company or person issuing the invoice.
            - date: The invoice date (format DD/MM/YYYY).
            - amount: The TOTAL amount to be paid (Net a Payer / Total TTC). Return as a number or string with 3 decimal places if applicable.
            - reference: The invoice number or reference code.
            - matriculeFiscale: The Tax ID (MF / Matricule Fiscale) of the SUPPLIER. (Format example: 1234567/A/M/000 or similar).

            If a field is not found, set it to empty string "".
        `;

        const imagePart = {
            inlineData: {
                data: fileBuffer.toString("base64"),
                mimeType: mimetype // e.g. "image/png" or "application/pdf"
            },
        };

        console.log("[OCR] Sending request to Gemini...");
        const result = await model.generateContent([prompt, imagePart]);
        const response = await result.response;
        const text = response.text();

        console.log("[OCR] Gemini Raw Response:", text);

        // Clean up the response to ensure it's valid JSON
        const cleanedText = text.replace(/```json/g, '').replace(/```/g, '').trim();

        try {
            const data = JSON.parse(cleanedText);
            console.log("[OCR] Parsed Data:", data);
            return data;
        } catch (jsonError) {
            console.error("Failed to parse Gemini JSON. Raw text:", text);
            throw new AppError("Failed to parse invoice data from AI response", 500);
        }

    } catch (error) {
        console.error('Gemini OCR Error:', error);
        // Pass through operational errors (like missing key)
        if (error.isOperational) throw error;
        throw new AppError(`AI Processing Failed: ${error.message}`, 500);
    }
};

// No longer needed, but kept empty/helper if referenced elsewhere, or can be removed.
exports.parseInvoiceText = (text) => { return {}; };
