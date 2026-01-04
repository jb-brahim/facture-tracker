const statsService = require('../services/statsService');
const exportService = require('../services/exportService');
const invoiceService = require('../services/invoiceService');
const catchAsync = require('../utils/catchAsync');

// @desc    Get dashboard stats
// @route   GET /api/v1/stats/dashboard
// @access  Private (Admin)
exports.getDashboardStats = catchAsync(async (req, res, next) => {
    const stats = await statsService.getDashboardStats();

    res.status(200).json({
        success: true,
        data: stats
    });
});

// @desc    Export invoices
// @route   GET /api/v1/stats/export
// @access  Private (Admin)
exports.exportInvoices = catchAsync(async (req, res, next) => {
    const { format } = req.query; // pdf or excel
    // Get all invoices (can apply filters if needed)
    // For now get all or filter by query
    const { results } = await invoiceService.getInvoices({ ...req.query, limit: 100000 }); // High limit for export

    if (format === 'excel') {
        await exportService.generateInvoiceExcel(res, results);
    } else {
        res.status(400).json({ success: false, message: 'Invalid format. Use excel' });
    }
});
