const mongoose = require('mongoose');

const InvoiceSchema = new mongoose.Schema({
    supplier: {
        type: mongoose.Schema.ObjectId,
        ref: 'Supplier',
        required: true
    },
    site: {
        type: mongoose.Schema.ObjectId,
        ref: 'Site',
        required: false
    },
    amount: {
        type: Number,
        required: [true, 'Please add an invoice amount']
    },
    invoiceDate: {
        type: Date,
        required: [true, 'Please add an invoice date']
    },
    supplierReference: {
        type: String,
        required: [true, 'Please add a supplier reference for the invoice']
    },
    // matriculeFiscale: {
    //     type: String,
    //     required: true
    // },
    matriculeFiscale: {
        type: String,
        required: true
    },
    imageId: {
        type: mongoose.Schema.ObjectId,
        ref: 'Image',
        required: false // Optional photo
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending'
    },
    month: {
        type: Number,
        index: true
    },
    year: {
        type: Number,
        index: true
    },
    // Tej Certificate Fields
    preTaxAmount: {
        type: Number, // Montant HT
        default: 0
    },
    vatRate: {
        type: Number, // Taux TVA (e.g., 19)
        default: 19
    },
    vatAmount: {
        type: Number, // Montant TVA
        default: 0
    },
    vatDetails: [{
        base: { type: Number, default: 0 },
        rate: { type: Number, default: 0 },
        amount: { type: Number, default: 0 }
    }],
    timbre: {
        type: Number,
        default: 1.000
    },
    rsRate: {
        type: Number, // Taux RS (e.g., 1)
        default: 0
    },
    rsAmount: {
        type: Number, // Montant RS
        default: 0
    },
    netPayable: {
        type: Number, // Montant Net Payé
        default: 0
    },
    paymentDate: {
        type: Date // Date de paiement
    },
    operationType: {
        type: String,
        default: 'Acquisitions des marchandises'
    },
    isConvention: {
        type: Boolean,
        default: false
    },
    submittedBy: {
        type: mongoose.Schema.ObjectId,
        ref: 'User',
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Middleware to automatically set month and year from invoiceDate
InvoiceSchema.pre('save', function (next) {
    if (this.invoiceDate) {
        const date = new Date(this.invoiceDate);
        this.month = date.getMonth() + 1; // 1-12
        this.year = date.getFullYear();
    }
    next();
});

// Prevent duplicate invoices (same supplier ref + same supplier)
InvoiceSchema.index({ supplier: 1, supplierReference: 1 }, { unique: true });

module.exports = mongoose.model('Invoice', InvoiceSchema);
