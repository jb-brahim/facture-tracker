const { registerUser, loginUser, updateUser, getUsers } = require('../services/authService');
const catchAsync = require('../utils/catchAsync');

// @desc    Register user
// @route   POST /api/v1/auth/register
// @access  Public (or Admin only depending on requirements)
exports.register = catchAsync(async (req, res, next) => {
    const { user, token, refreshToken } = await registerUser(req.body);

    res.status(201).json({
        success: true,
        token,
        refreshToken,
        data: user
    });
});

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
exports.login = catchAsync(async (req, res, next) => {
    const { email, password } = req.body;
    const { user, token, refreshToken } = await loginUser(email, password);

    res.status(200).json({
        success: true,
        token,
        refreshToken,
        data: user
    });
});

// @desc    Get current logged in user
// @route   GET /api/v1/auth/me
// @access  Private
exports.getMe = catchAsync(async (req, res, next) => {
    // User is already available in req.user from auth middleware
    res.status(200).json({
        success: true,
        data: req.user
    });
});
// @desc    Get all users
// @route   GET /api/v1/auth/users
// @access  Private (Admin)
exports.getUsers = catchAsync(async (req, res, next) => {
    const users = await getUsers();
    res.status(200).json({
        success: true,
        data: users
    });
});

// @desc    Update user
// @route   PATCH /api/v1/auth/users/:id
// @access  Private (Admin)
exports.updateUser = catchAsync(async (req, res, next) => {
    const user = await updateUser(req.params.id, req.body);
    res.status(200).json({
        success: true,
        data: user
    });
});
