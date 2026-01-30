const mongoose = require('mongoose');

const SupplierSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please add a supplier name'],
        trim: true
    },
    matriculeFiscale: {
        type: String,
        required: [true, 'Please add a fiscal ID (matricule fiscale)'],
        unique: true,
        trim: true
    },
    contactInfo: {
        type: String,
        default: ''
    },
    totalAmount: {
        type: Number,
        default: 0
    },
    invoiceCount: {
        type: Number,
        default: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    lastUsedAt: {
        type: Date
    }
});

module.exports = mongoose.model('Supplier', SupplierSchema);
