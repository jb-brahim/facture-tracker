const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
    supplier: {
        type: mongoose.Schema.ObjectId,
        ref: 'Supplier',
        required: false,
        default: null
    },
    type: {
        type: String,
        enum: ['cheque', 'traite', 'virement'],
        required: [true, 'Please specify payment type (cheque, traite, or virement)']
    },
    virementType: {
        type: String,
        enum: ['simple', 'multiple'],
        default: null
    },
    transfers: [{
        beneficiaryName: { type: String, trim: true },
        rib: { type: String, trim: true },
        amount: { type: Number },
        motif: { type: String, trim: true }
    }],
    reference: {
        type: String,
        required: [true, 'Please add a payment reference number'],
        trim: true
    },
    amount: {
        type: Number,
        required: [true, 'Please add a payment amount']
    },
    remainingAmount: {
        type: Number
    },
    date: {
        type: Date,
        required: [true, 'Please add the payment date']
    },
    dueDate: {
        type: Date // For traites only
    },
    bank: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ['active', 'scheduled', 'depleted', 'cancelled'],
        default: 'active'
    },
    lowBalanceNotified: {
        type: Boolean,
        default: false
    },
    createdBy: {
        type: mongoose.Schema.ObjectId,
        ref: 'User',
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Set remainingAmount = amount on creation
PaymentSchema.pre('save', function (next) {
    if (this.isNew && this.remainingAmount === undefined) {
        this.remainingAmount = this.amount;
    }
    next();
});

module.exports = mongoose.model('Payment', PaymentSchema);
