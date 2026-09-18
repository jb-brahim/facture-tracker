const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const Supplier = require('../models/Supplier');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');

const LOW_BALANCE_THRESHOLD_PCT = 10; // 10%

/**
 * Deducts an invoice amount from the supplier's active payments (oldest first).
 * Cascades across multiple payments if the first is depleted.
 * Triggers a low-balance notification at 10% remaining.
 * @param {String} supplierId
 * @param {Number} amountToDeduct
 */
const applyInvoiceToPayments = async (supplierId, amountToDeduct) => {
    // Fetch all active payments for this supplier, sorted by oldest date first
    const payments = await Payment.find({
        supplier: supplierId,
        status: 'active'
    }).sort({ date: 1 });

    if (!payments || payments.length === 0) {
        // No active payments found — just continue, no deduction
        return;
    }

    let remaining = amountToDeduct;

    for (const payment of payments) {
        if (remaining <= 0) break;

        const deduction = Math.min(payment.remainingAmount, remaining);
        payment.remainingAmount -= deduction;
        remaining -= deduction;

        // Mark as depleted if empty
        if (payment.remainingAmount <= 0) {
            payment.remainingAmount = 0;
            payment.status = 'depleted';
        }

        // Check for low-balance threshold (10%)
        const threshold = payment.amount * (LOW_BALANCE_THRESHOLD_PCT / 100);
        if (
            payment.status === 'active' &&
            payment.remainingAmount <= threshold &&
            !payment.lowBalanceNotified
        ) {
            payment.lowBalanceNotified = true;
            const supplier = await Supplier.findById(supplierId).select('name');
            const typeLabel = payment.type === 'cheque' ? 'Cheque' : payment.type === 'traite' ? 'Traite' : 'Virement';
            await Notification.create({
                message: `⚠️ Payment ${typeLabel} #${payment.reference} for ${supplier?.name || 'supplier'} is running low: ${payment.remainingAmount.toFixed(3)} TND remaining (≤ ${LOW_BALANCE_THRESHOLD_PCT}% of ${payment.amount.toFixed(3)} TND)`,
                type: 'payment'
            });
        }

        await payment.save();
    }
};

/**
 * Create a new payment (cheque, traite, or virement).
 */
const createPayment = async (data, user) => {
    let supplier = null;
    if (data.supplier) {
        supplier = await Supplier.findById(data.supplier);
        if (!supplier) {
            throw new AppError('Supplier not found', 404);
        }
    } else {
        data.supplier = null;
    }

    if (data.type === 'virement') {
        data.virementType = data.virementType || 'simple';
        if (Array.isArray(data.transfers) && data.transfers.length > 0) {
            const sumTransfers = data.transfers.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
            if (sumTransfers > 0) {
                data.amount = sumTransfers;
            }
        }
    }

    data.createdBy = user.id;

    const payment = await Payment.create(data);

    // Log activity
    await ActivityLog.create({
        entityType: 'payment',
        action: 'created',
        paymentType: payment.type,
        invoiceRef: payment.reference,
        supplierName: supplier ? supplier.name : '—',
        amount: payment.amount,
        previousAmount: null,
        performedBy: user ? user.id : null,
        performedByName: user ? (user.name || user.email || 'Unknown') : 'System',
        paymentId: payment._id
    });

    return payment;
};

/**
 * Get all payments with optional filters.
 */
const getPayments = async (queryParams) => {
    const reqQuery = { ...queryParams };
    const removeFields = ['page', 'limit', 'sort', 'search'];
    removeFields.forEach(param => delete reqQuery[param]);

    let filter = { ...reqQuery };

    if (queryParams.search) {
        const searchRegex = new RegExp(queryParams.search, 'i');
        const matchingSuppliers = await Supplier.find({ name: searchRegex }).select('_id');
        const supplierIds = matchingSuppliers.map(s => s._id);
        filter.$or = [
            { reference: searchRegex },
            { bank: searchRegex },
            { supplier: { $in: supplierIds } }
        ];
    }

    const page = parseInt(queryParams.page, 10) || 1;
    const limit = parseInt(queryParams.limit, 10) || 20;
    const startIndex = (page - 1) * limit;
    const total = await Payment.countDocuments(filter);

    const payments = await Payment.find(filter)
        .populate('supplier', 'name matriculeFiscale')
        .populate('createdBy', 'name')
        .sort(queryParams.sort || '-date')
        .skip(startIndex)
        .limit(limit);

    return { payments, total, page, limit };
};

/**
 * Get a single payment by ID.
 */
const getPayment = async (id) => {
    const payment = await Payment.findById(id)
        .populate('supplier', 'name matriculeFiscale')
        .populate('createdBy', 'name');
    if (!payment) {
        throw new AppError('Payment not found', 404);
    }
    return payment;
};

/**
 * Cancel (soft-delete) a payment.
 */
const cancelPayment = async (id, user) => {
    const payment = await Payment.findById(id).populate('supplier', 'name');
    if (!payment) {
        throw new AppError('Payment not found', 404);
    }
    payment.status = 'cancelled';
    await payment.save();

    // Log activity
    await ActivityLog.create({
        entityType: 'payment',
        action: 'cancelled',
        paymentType: payment.type,
        invoiceRef: payment.reference,
        supplierName: payment.supplier ? payment.supplier.name : 'Unknown',
        amount: payment.amount,
        previousAmount: null,
        performedBy: user ? user.id : null,
        performedByName: user ? (user.name || user.email || 'Unknown') : 'System',
        paymentId: payment._id
    });

    return payment;
};

/**
 * Get the Grand-Livre (ledger) for a supplier.
 * Returns an interleaved, sorted list of payments and invoices with a running balance.
 */
const getSupplierLedger = async (supplierId) => {
    const Payment = require('../models/Payment');
    const Invoice = require('../models/Invoice');

    const [payments, invoices] = await Promise.all([
        Payment.find({ supplier: supplierId })
            .populate('createdBy', 'name')
            .lean(),
        Invoice.find({ supplier: supplierId })
            .populate('submittedBy', 'name')
            .lean()
    ]);

    // Map payments as DEBIT entries (adds to prepaid balance)
    const paymentEntries = payments.map(p => {
        const typeCode = p.type === 'cheque' ? 'CHQ' : p.type === 'traite' ? 'TRT' : 'VIR';
        const typeName = p.type === 'cheque' ? 'Chèque' : p.type === 'traite' ? 'Traite' : 'Virement';
        return {
            _id: p._id,
            date: p.date,
            type: typeCode,
            label: `${typeName} #${p.reference}${p.bank ? ` - ${p.bank}` : ''}`,
            reference: p.reference,
            debit: p.amount,   // Payment gives credit to our account
            credit: 0,
            status: p.status,
            remainingAmount: p.remainingAmount,
            entryType: 'payment'
        };
    });

    // Map invoices as CREDIT entries (reduces prepaid balance)
    const invoiceEntries = invoices.map(i => ({
        _id: i._id,
        date: i.invoiceDate,
        type: 'FAC',
        label: `Facture ${i.supplierReference}`,
        reference: i.supplierReference,
        debit: 0,
        credit: i.amount, // Invoice reduces our balance
        status: i.status,
        entryType: 'invoice'
    }));

    // Merge and sort by date ascending
    const allEntries = [...paymentEntries, ...invoiceEntries].sort(
        (a, b) => new Date(a.date) - new Date(b.date)
    );

    // Calculate running balance
    let runningBalance = 0;
    const ledger = allEntries.map(entry => {
        runningBalance += (entry.debit - entry.credit);
        return { ...entry, balance: runningBalance };
    });

    return ledger;
};

/**
 * Update an existing payment (cheque or traite).
 * Allows editing reference, amount, date, dueDate, bank, type.
 * Recalculates remainingAmount proportionally if amount changes.
 */
const updatePayment = async (id, data, user) => {
    const payment = await Payment.findById(id).populate('supplier', 'name');
    if (!payment) {
        throw new AppError('Payment not found', 404);
    }

    const previousAmount = payment.amount;

    const newType = data.type || payment.type;
    if (newType === 'virement' && Array.isArray(data.transfers) && data.transfers.length > 0) {
        const sumTransfers = data.transfers.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
        if (sumTransfers > 0) {
            data.amount = sumTransfers;
        }
    }

    // If amount is being changed, adjust remainingAmount proportionally
    if (data.amount !== undefined && data.amount !== payment.amount) {
        const usedAmount = payment.amount - payment.remainingAmount;
        const newRemaining = data.amount - usedAmount;
        payment.remainingAmount = Math.max(0, newRemaining);

        // Update status based on new remaining
        if (payment.remainingAmount <= 0) {
            payment.remainingAmount = 0;
            payment.status = 'depleted';
        } else if (payment.status === 'depleted') {
            payment.status = 'active';
        }
    }

    if (data.supplier !== undefined) {
        data.supplier = data.supplier ? data.supplier : null;
    }

    // Update editable fields
    const editableFields = ['reference', 'amount', 'date', 'dueDate', 'bank', 'type', 'virementType', 'transfers', 'supplier'];
    editableFields.forEach(field => {
        if (data[field] !== undefined) {
            payment[field] = data[field];
        }
    });

    await payment.save();

    // Log activity
    await ActivityLog.create({
        entityType: 'payment',
        action: 'updated',
        paymentType: payment.type,
        invoiceRef: payment.reference,
        supplierName: payment.supplier ? payment.supplier.name : 'Unknown',
        amount: payment.amount,
        previousAmount: previousAmount,
        performedBy: user ? user.id : null,
        performedByName: user ? (user.name || user.email || 'Unknown') : 'System',
        paymentId: payment._id
    });

    return payment;
};

/**
 * Permanently delete a payment record.
 */
const deletePayment = async (id, user) => {
    const payment = await Payment.findById(id).populate('supplier', 'name');
    if (!payment) {
        throw new AppError('Payment not found', 404);
    }

    const paymentType = payment.type;
    const reference = payment.reference;
    const supplierName = payment.supplier ? payment.supplier.name : 'Unknown';
    const amount = payment.amount;

    await payment.deleteOne();

    // Log activity
    await ActivityLog.create({
        entityType: 'payment',
        action: 'deleted',
        paymentType: paymentType,
        invoiceRef: reference,
        supplierName: supplierName,
        amount: amount,
        previousAmount: null,
        performedBy: user ? user.id : null,
        performedByName: user ? (user.name || user.email || 'Unknown') : 'System',
        paymentId: null
    });

    return true;
};

module.exports = {
    createPayment,
    getPayments,
    getPayment,
    updatePayment,
    cancelPayment,
    deletePayment,
    applyInvoiceToPayments,
    getSupplierLedger
};
