const invoiceService = require('../services/invoiceService');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const ocrService = require('../services/ocrService');
const pdfService = require('../services/pdfService');
const Invoice = require('../models/Invoice');
const mongoose = require('mongoose');

const Image = require('../models/Image');

// ... (existing functions)

/**
 * @desc    Download RS Certificate PDF
 * @route   GET /api/v1/invoices/:id/rs-certificate
 * @access  Private
 */
exports.downloadRSCertificate = catchAsync(async (req, res, next) => {
    const invoice = await Invoice.findById(req.params.id).populate('supplier site');

    if (!invoice) {
        return next(new AppError('Invoice not found', 404));
    }

    const pdfBuffer = await pdfService.generateRSCertificate(invoice);

    res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename=RS_Cert_${invoice.supplierReference}.pdf`,
        'Content-Length': pdfBuffer.length
    });

    res.status(200).send(pdfBuffer);
});

// @desc    Upload invoice image to DB
// @route   POST /api/v1/invoices/upload
// @access  Private (Accountant, Admin)
exports.uploadInvoiceImage = catchAsync(async (req, res, next) => {
    if (!req.file) {
        return next(new AppError('Please upload a file', 400));
    }

    // Save to DB
    const image = await Image.create({
        name: req.file.originalname,
        data: req.file.buffer,
        contentType: req.file.mimetype,
        user: req.user.id
    });

    res.status(200).json({
        success: true,
        data: image._id // Return ID to be used in invoice creation
    });
});

// @desc    Get invoice image
// @route   GET /api/v1/invoices/image/:id
// @access  Private
exports.getInvoiceImage = catchAsync(async (req, res, next) => {
    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return next(new AppError('Invalid image ID format', 400));
    }
    const image = await Image.findById(req.params.id);

    if (!image) {
        return next(new AppError('Image not found', 404));
    }

    res.set('Content-Type', image.contentType);
    res.send(image.data);
});

// @desc    Create invoice
// @route   POST /api/v1/invoices
// @access  Private (Accountant, Admin)
exports.createInvoice = catchAsync(async (req, res, next) => {
    // Handle optional file upload
    if (req.file) {
        const image = await Image.create({
            name: req.file.originalname,
            data: req.file.buffer,
            contentType: req.file.mimetype,
            user: req.user.id
        });
        req.body.imageId = image._id;
    }

    const invoice = await invoiceService.createInvoice(req.body, req.user);

    res.status(201).json({
        success: true,
        data: invoice
    });
});

// @desc    Get invoices
// @route   GET /api/v1/invoices
// @access  Private (Read Access: Admin, maybe Accountant)
exports.getInvoices = catchAsync(async (req, res, next) => {
    const { results, total, page, limit, summary } = await invoiceService.getInvoices(req.query);

    res.status(200).json({
        success: true,
        count: results.length,
        pagination: {
            total,
            page,
            limit
        },
        summary,
        data: results
    });
});
// @desc    Update invoice
// @route   PUT /api/v1/invoices/:id
// @access  Private (Accountant)
exports.updateInvoice = catchAsync(async (req, res, next) => {
    const invoice = await invoiceService.updateInvoice(req.params.id, req.body, req.user);

    res.status(200).json({
        success: true,
        data: invoice
    });
});

// @desc    Delete invoice
// @route   DELETE /api/v1/invoices/:id
// @access  Private (Accountant)
exports.deleteInvoice = catchAsync(async (req, res, next) => {
    await invoiceService.deleteInvoice(req.params.id, req.user);

    res.status(200).json({
        success: true,
        data: {}
    });
});

/**
 * @desc    Perform OCR on an uploaded image
 * @route   POST /api/v1/invoices/ocr
 * @access  Private (Accountant)
 */
exports.performOCR = catchAsync(async (req, res, next) => {
    if (!req.file) {
        return next(new AppError('Please upload an image for OCR', 400));
    }

    const fs = require('fs');
    let buffer = req.file.buffer;

    // If using diskStorage, buffer is undefined, so read from path
    if (!buffer && req.file.path) {
        try {
            buffer = fs.readFileSync(req.file.path);

            // Optional: Delete the temp file after reading if not needed elsewhere
            // fs.unlinkSync(req.file.path); 
        } catch (err) {
            console.error('File read error:', err);
            return next(new AppError('Failed to read uploaded file', 500));
        }
    }

    if (!buffer) {
        return next(new AppError('File buffer is empty', 500));
    }

    const data = await ocrService.extractInvoiceData(buffer, req.file.mimetype);

    res.status(200).json({
        success: true,
        data
    });
});
