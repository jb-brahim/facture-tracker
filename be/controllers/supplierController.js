const supplierService = require('../services/supplierService');
const catchAsync = require('../utils/catchAsync');

// @desc    Create new supplier
// @route   POST /api/v1/suppliers
// @access  Private (Accountant, Admin)
exports.createSupplier = catchAsync(async (req, res, next) => {
    const supplier = await supplierService.createSupplier(req.body);

    res.status(201).json({
        success: true,
        data: supplier
    });
});

// @desc    Get all suppliers
// @route   GET /api/v1/suppliers
// @access  Private
exports.getSuppliers = catchAsync(async (req, res, next) => {
    const suppliers = await supplierService.getSuppliers();

    res.status(200).json({
        success: true,
        count: suppliers.length,
        data: suppliers
    });
});

// @desc    Get single supplier
// @route   GET /api/v1/suppliers/:id
// @access  Private
exports.getSupplier = catchAsync(async (req, res, next) => {
    const supplier = await supplierService.getSupplier(req.params.id);

    res.status(200).json({
        success: true,
        data: supplier
    });
});

// @desc    Update supplier
// @route   PUT /api/v1/suppliers/:id
// @access  Private (Admin, maybe Accountant)
exports.updateSupplier = catchAsync(async (req, res, next) => {
    console.log('--- UPDATE SUPPLIER CONTROLLER START ---');
    console.log('Params:', req.params);
    console.log('Body:', req.body);
    try {
        const supplier = await supplierService.updateSupplier(req.params.id, req.body);
        console.log('Supplier update controller success!');
        res.status(200).json({
            success: true,
            data: supplier
        });
    } catch (error) {
        console.error('Supplier update controller error:', error);
        next(error);
    }
});

// @desc    Delete supplier
// @route   DELETE /api/v1/suppliers/:id
// @access  Private (Admin)
exports.deleteSupplier = catchAsync(async (req, res, next) => {
    await supplierService.deleteSupplier(req.params.id);

    res.status(200).json({
        success: true,
        data: {}
    });
});
