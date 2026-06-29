const express = require('express');
const { getDashboardStats, exportInvoices } = require('../controllers/statsController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// Protect all routes
router.use(protect);
router.use(authorize('admin', 'owner')); // Admin and Owner for stats/exports

router.get('/dashboard', getDashboardStats);
router.get('/export', exportInvoices);

module.exports = router;
