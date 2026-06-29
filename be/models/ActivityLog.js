const mongoose = require('mongoose');

const ActivityLogSchema = new mongoose.Schema({
    action: {
        type: String,
        enum: ['created', 'updated', 'deleted'],
        required: true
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
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('ActivityLog', ActivityLogSchema);
