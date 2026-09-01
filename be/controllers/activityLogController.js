const ActivityLog = require('../models/ActivityLog');
const catchAsync = require('../utils/catchAsync');

// @desc    Get activity logs (owner only)
// @route   GET /api/v1/activity-logs
// @access  Private (Owner)
exports.getActivityLogs = catchAsync(async (req, res, next) => {
    const limit = parseInt(req.query.limit) || 200;
    const page  = parseInt(req.query.page)  || 1;
    const skip  = (page - 1) * limit;

    const filter = {};
    if (req.query.action) filter.action = req.query.action;
    if (req.query.entityType) filter.entityType = req.query.entityType;
    if (req.query.paymentType) filter.paymentType = req.query.paymentType;

    const [logs, total] = await Promise.all([
        ActivityLog.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        ActivityLog.countDocuments(filter)
    ]);

    // Compute running total (newest first, so reverse for running sum)
    const chronological = [...logs].reverse();
    let running = 0;
    chronological.forEach(l => {
        if (l.action === 'created') running += l.amount || 0;
        if (l.action === 'deleted') running -= l.amount || 0;
    });

    res.status(200).json({
        success: true,
        total,
        count: logs.length,
        grandTotal: running,
        data: logs
    });
});
