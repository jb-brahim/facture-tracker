const mongoose = require('mongoose');

const ActivityLogSchema = new mongoose.Schema({
    entityType: {
        type: String,
        enum: ['invoice', 'payment'],
        default: 'invoice'
    },
    action: {
        type: String,
        enum: ['created', 'updated', 'deleted', 'cancelled'],
        required: true
    },
    paymentType: {
        type: String,
        enum: ['cheque', 'traite', 'virement'],
        default: null
    },
    invoiceRef: {
        type: String,
        required: true
    },
    supplierName: {
        type: String,
        default: 'Unknown'
    },
    amount: {
        type: Number,
        default: 0
    },
    previousAmount: {
        type: Number,  // for updates — old amount
        default: null
    },
    performedBy: {
        type: mongoose.Schema.ObjectId,
        ref: 'User'
    },
    performedByName: {
        type: String,
        default: 'Unknown'
    },
    invoiceId: {
        type: mongoose.Schema.ObjectId,
        ref: 'Invoice',
        default: null
    },
    paymentId: {
        type: mongoose.Schema.ObjectId,
        ref: 'Payment',
        default: null
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('ActivityLog', ActivityLogSchema);
