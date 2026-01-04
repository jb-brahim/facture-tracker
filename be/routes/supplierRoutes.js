const express = require('express');
const {
    createSupplier,
    getSuppliers,
    getSupplier,
    updateSupplier,
    deleteSupplier
} = require('../controllers/supplierController');
const { protect, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
    createSupplier: createSupplierSchema,
    updateSupplier: updateSupplierSchema,
    getSupplier: getSupplierSchema
} = require('../validators/supplier');

const router = express.Router();

// Protect all routes
router.use(protect);

router
    .route('/')
    .get(getSuppliers)
    .post(authorize('accountant'), validate(createSupplierSchema), createSupplier);

router
    .route('/:id')
    .get(validate(getSupplierSchema), getSupplier)
    .put(authorize('accountant'), validate(updateSupplierSchema), updateSupplier)
    .delete(authorize('accountant'), deleteSupplier);

module.exports = router;
