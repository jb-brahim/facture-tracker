const paymentService = require('../services/paymentService');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');

// @desc    Create a new payment (cheque or traite)
// @route   POST /api/v1/payments
// @access  Private (Admin, Accountant)
exports.createPayment = catchAsync(async (req, res, next) => {
    const payment = await paymentService.createPayment(req.body, req.user);

    res.status(201).json({
        success: true,
        data: payment
    });
});

// @desc    Get all payments
// @route   GET /api/v1/payments
// @access  Private
exports.getPayments = catchAsync(async (req, res, next) => {
    const { payments, total, page, limit } = await paymentService.getPayments(req.query);

    res.status(200).json({
        success: true,
        count: payments.length,
        pagination: { total, page, limit },
        data: payments
    });
});

// @desc    Get single payment
// @route   GET /api/v1/payments/:id
// @access  Private
exports.getPayment = catchAsync(async (req, res, next) => {
    const payment = await paymentService.getPayment(req.params.id);

    res.status(200).json({
        success: true,
        data: payment
    });
});

// @desc    Cancel a payment
// @route   DELETE /api/v1/payments/:id/cancel
// @access  Private (Admin, Accountant)
exports.cancelPayment = catchAsync(async (req, res, next) => {
    const payment = await paymentService.cancelPayment(req.params.id, req.user);

    res.status(200).json({
        success: true,
        data: payment
    });
});

// @desc    Update a payment (cheque or traite)
// @route   PUT /api/v1/payments/:id
// @access  Private (Admin, Accountant)
exports.updatePayment = catchAsync(async (req, res, next) => {
    const payment = await paymentService.updatePayment(req.params.id, req.body, req.user);

    res.status(200).json({
        success: true,
        data: payment
    });
});

// @desc    Permanently delete a payment
// @route   DELETE /api/v1/payments/:id
// @access  Private (Admin, Accountant)
exports.deletePayment = catchAsync(async (req, res, next) => {
    await paymentService.deletePayment(req.params.id, req.user);

    res.status(200).json({
        success: true,
        data: {}
    });
});

// @desc    Get Grand-Livre (ledger) for a supplier
// @route   GET /api/v1/payments/ledger/:supplierId
// @access  Private
exports.getSupplierLedger = catchAsync(async (req, res, next) => {
    const ledger = await paymentService.getSupplierLedger(req.params.supplierId);

    res.status(200).json({
        success: true,
        count: ledger.length,
        data: ledger
    });
});
