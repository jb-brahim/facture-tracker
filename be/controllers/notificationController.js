const Notification = require('../models/Notification');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');

// @desc    Get all notifications
// @route   GET /api/v1/notifications
// @access  Private (Admin)
exports.getNotifications = catchAsync(async (req, res, next) => {
    const notifications = await Notification.find().sort({ createdAt: -1 }).limit(50);

    res.status(200).json({
        success: true,
        count: notifications.length,
        data: notifications
    });
});

// @desc    Mark notification as read
// @route   PUT /api/v1/notifications/:id/read
// @access  Private (Admin)
exports.markAsRead = catchAsync(async (req, res, next) => {
    const notification = await Notification.findByIdAndUpdate(
        req.params.id,
        { read: true },
        { new: true, runValidators: true }
    );

    if (!notification) {
        return next(new AppError('Notification not found', 404));
    }

    res.status(200).json({
        success: true,
        data: notification
    });
});

// @desc    Mark all notifications as read
// @route   PUT /api/v1/notifications/read-all
// @access  Private (Admin)
exports.markAllAsRead = catchAsync(async (req, res, next) => {
    await Notification.updateMany({ read: false }, { read: true });

    res.status(200).json({
        success: true,
        data: {}
    });
});
