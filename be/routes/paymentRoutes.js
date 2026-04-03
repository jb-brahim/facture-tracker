const express = require('express');
const {
    createPayment,
    getPayments,
    getPayment,
    cancelPayment,
    getSupplierLedger
} = require('../controllers/paymentController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// Protect all routes
router.use(protect);

// Grand-Livre ledger for a specific supplier
router.get('/ledger/:supplierId', getSupplierLedger);

router
    .route('/')
    .get(getPayments)
    .post(authorize('accountant', 'admin'), createPayment);

router
    .route('/:id')
    .get(getPayment)
    .delete(authorize('accountant', 'admin'), cancelPayment);

module.exports = router;
