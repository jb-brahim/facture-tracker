const express = require('express');
const {
    createInvoice,
    getInvoices,
    updateInvoice,
    deleteInvoice,
    uploadInvoiceImage,
    getInvoiceImage,
    performOCR,
    downloadRSCertificate
} = require('../controllers/invoiceController');
const { protect, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const upload = require('../middlewares/upload');
const { createInvoice: createInvoiceSchema } = require('../validators/invoice');

const router = express.Router();

// Protect all routes
router.use(protect);

router.post('/upload',
    authorize('accountant'),
    upload.single('file'),
    uploadInvoiceImage
);

router.post('/ocr',
    authorize('accountant'),
    upload.single('file'),
    performOCR
);

router.get('/:id/rs-certificate', downloadRSCertificate);

router.get('/image/:id', getInvoiceImage);

router
    .route('/')
    .get(getInvoices)
    .post(
        authorize('accountant'),
        upload.single('file'), // Allow file upload
        validate(createInvoiceSchema),
        createInvoice
    );

router
    .route('/:id')
    .put(authorize('accountant'), updateInvoice)
    .delete(authorize('accountant'), deleteInvoice);


module.exports = router;
