const express = require('express');
const {
    createPayment,
    getPayments,
    getPayment,
    updatePayment,
    cancelPayment,
    deletePayment,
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
    .put(authorize('accountant', 'admin'), updatePayment)
    .delete(authorize('accountant', 'admin'), deletePayment);

// Soft-cancel (keeps record, marks as cancelled)
router.patch('/:id/cancel', authorize('accountant', 'admin'), cancelPayment);

module.exports = router;
