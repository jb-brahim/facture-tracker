const User = require('../models/User');
const AppError = require('../utils/AppError');

/**
 * Register a new user
 * @param {Object} userData 
 * @returns {Object} { user, token }
 */
const registerUser = async (userData) => {
    const { name, email, password, role } = userData;

    // Check if user exists
    const userExists = await User.findOne({ email });

    if (userExists) {
        throw new AppError('User already exists', 400);
    }

    // Create user
    const user = await User.create({
        name,
        email,
        password,
        role
    });

    const token = user.getSignedJwtToken();
    const refreshToken = user.getRefreshToken();

    return { user, token, refreshToken };
};

/**
 * Login user
 * @param {String} email 
 * @param {String} password 
 * @returns {Object} { user, token }
 */
const loginUser = async (email, password) => {
    // Check for user
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
        throw new AppError('Invalid credentials', 401);
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
        throw new AppError('Invalid credentials', 401);
    }

    if (user.status !== 'active') {
        throw new AppError('User account is disabled', 403);
    }

    const token = user.getSignedJwtToken();
    const refreshToken = user.getRefreshToken();

    return { user, token, refreshToken };
};

/**
 * Update user profile
 * @param {String} id 
 * @param {Object} data 
 * @returns {Object} Updated User
 */
const updateUser = async (id, data) => {
    const user = await User.findById(id);
    if (!user) {
        throw new AppError('User not found', 404);
    }

    if (data.name) user.name = data.name;
    if (data.password) user.password = data.password;
    if (data.email) user.email = data.email;

    await user.save();

    return user;
};

/**
 * Get all users
 * @returns {Array} List of users
 */
const getUsers = async () => {
    return await User.find();
};

module.exports = {
    registerUser,
    loginUser,
    updateUser,
    getUsers
};
