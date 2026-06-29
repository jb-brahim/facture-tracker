const express = require('express');
const { register, login, getMe, getUsers, updateUser } = require('../controllers/authController');
const { protect, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { register: registerSchema, login: loginSchema } = require('../validators/auth');

const router = express.Router();

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.get('/me', protect, getMe);

// Admin and Owner routes for user management
router.get('/', protect, authorize('admin', 'owner'), getUsers);
router.patch('/:id', protect, authorize('admin', 'owner'), updateUser);

module.exports = router;
