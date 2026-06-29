const express = require('express');
const { getActivityLogs } = require('../controllers/activityLogController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// Owner (and admin) can view all activity logs
router.get('/', protect, authorize('owner', 'admin'), getActivityLogs);

module.exports = router;
