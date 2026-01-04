const multer = require('multer');
const path = require('path');
const AppError = require('../utils/AppError');

// Set storage engine
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, process.env.FILE_UPLOAD_PATH || './uploads');
    },
    filename: function (req, file, cb) {
        // Generate unique filename: invoice-userId-timestamp.ext
        cb(null, `invoice-${req.user.id}-${Date.now()}${path.extname(file.originalname)}`);
    }
});

// Check file type
const fileFilter = (req, file, cb) => {
    // Allowed ext
    const filetypes = /jpeg|jpg|png|pdf/;
    // Check ext
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    // Check mime
    const mimetype = filetypes.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    } else {
        cb(new AppError('Error: Images or PDFs Only!', 400), false);
    }
};

const upload = multer({
    storage: storage,
    limits: { fileSize: process.env.MAX_FILE_UPLOAD || 5000000 }, // 5MB limit
    fileFilter: fileFilter
});

module.exports = upload;
