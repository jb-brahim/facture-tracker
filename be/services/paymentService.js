const Payment = require('../models/Payment');
const Invoice = require('../models/Invoice');
const Notification = require('../models/Notification');
const Supplier = require('../models/Supplier');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');

const LOW_BALANCE_THRESHOLD_PCT = 10; // 10%
const round3 = (num) => Math.round((Number(num) || 0) * 1000) / 1000;

const toYMD = (d) => {
    if (!d) return null;
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return null;
    return dt.toISOString().slice(0, 10);
};

const getTodayYMD = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

/**
 * A traite with a dueDate in the future (dueDate > today) has not matured yet.
 * It stays 'scheduled' and does NOT deduct money until its dueDate arrives.
 */
const isTraiteScheduled = (payment, todayYMD = getTodayYMD()) => {
    if (!payment || payment.type !== 'traite' || !payment.dueDate) return false;
    const dueYMD = toYMD(payment.dueDate);
    return Boolean(dueYMD && dueYMD > todayYMD);
};

const getEffectiveDate = (payment) => {
    if (payment.type === 'traite' && payment.dueDate) {
        return new Date(payment.dueDate).getTime();
    }
    return new Date(payment.date || payment.createdAt || 0).getTime();
};

/**
 * Recalculates remainingAmount and status ('active' | 'scheduled' | 'depleted')
 * for ALL non-cancelled payments of a supplier against ALL non-rejected invoices:
 * - Future traites (dueDate > today) remain 'scheduled' with full remainingAmount.
 * - Matured payments are sorted by effective date (dueDate for traites, date for others)
 *   and consumed oldest-first by the supplier's invoices.
 *
 * @param {String|ObjectId} supplierId
 * @param {Object} [options]
 * @param {Boolean} [options.notify=true] Whether to emit low-balance notifications
 */
const recalculateSupplierPayments = async (supplierId, { notify = true } = {}) => {
    if (!supplierId) return;

    const todayYMD = getTodayYMD();

    const [payments, invoices] = await Promise.all([
        Payment.find({
            supplier: supplierId,
            status: { $ne: 'cancelled' }
        }),
        Invoice.find({
            supplier: supplierId,
            status: { $ne: 'rejected' }
        }).select('amount rsAmount').lean()
    ]);

    if (!payments.length) return;

    const scheduledPayments = [];
    const maturedPayments = [];

    for (const p of payments) {
        if (isTraiteScheduled(p, todayYMD)) {
            scheduledPayments.push(p);
        } else {
            maturedPayments.push(p);
        }
    }

    // Sort matured payments chronologically by effective date (dueDate for traites, date for others)
    maturedPayments.sort((a, b) => {
        const diff = getEffectiveDate(a) - getEffectiveDate(b);
        if (diff !== 0) return diff;
        return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
    });

    // Payments cover the supplier's Net Payable (TTC - RS), since RS is withheld and paid by us to the state
    let remainingToCover = round3(
        invoices.reduce(
            (sum, inv) => sum + Math.max(0, round3((Number(inv.amount) || 0) - (Number(inv.rsAmount) || 0))),
            0
        )
    );

    let supplierDoc = null;
    const bulkOps = [];

    // 1. Keep future traites untouched as 'scheduled'
    for (const payment of scheduledPayments) {
        const payAmount = round3(payment.amount);
        const oldRemaining = round3(payment.remainingAmount ?? payAmount);
        if (
            Math.abs(oldRemaining - payAmount) > 0.0005 ||
            payment.status !== 'scheduled' ||
            Boolean(payment.lowBalanceNotified) !== false
        ) {
            bulkOps.push({
                updateOne: {
                    filter: { _id: payment._id },
                    update: {
                        $set: {
                            remainingAmount: payAmount,
                            status: 'scheduled',
                            lowBalanceNotified: false
                        }
                    }
                }
            });
        }
    }

    // 2. Apply supplier invoices against matured payments (oldest first)
    for (const payment of maturedPayments) {
        const payAmount = round3(payment.amount);
        const deduction = Math.min(payAmount, remainingToCover);
        const newRemaining = round3(Math.max(0, payAmount - deduction));
        remainingToCover = round3(Math.max(0, remainingToCover - deduction));

        const newStatus = newRemaining <= 0 ? 'depleted' : 'active';
        const threshold = payAmount * (LOW_BALANCE_THRESHOLD_PCT / 100);
        let newLowBalanceNotified = Boolean(payment.lowBalanceNotified);

        if (newStatus === 'active' && payAmount > 0 && newRemaining <= threshold) {
            if (notify && !newLowBalanceNotified) {
                newLowBalanceNotified = true;
                if (!supplierDoc) {
                    supplierDoc = await Supplier.findById(supplierId).select('name').lean();
                }
                const typeLabel =
                    payment.type === 'cheque' ? 'Cheque' : payment.type === 'traite' ? 'Traite' : 'Virement';
                await Notification.create({
                    message: `⚠️ Payment ${typeLabel} #${payment.reference} for ${supplierDoc?.name || 'supplier'} is running low: ${newRemaining.toFixed(3)} TND remaining (≤ ${LOW_BALANCE_THRESHOLD_PCT}% of ${payAmount.toFixed(3)} TND)`,
                    type: 'payment'
                });
            }
        } else if (newStatus === 'active' && newRemaining > threshold) {
            newLowBalanceNotified = false;
        }

        const oldRemaining = round3(payment.remainingAmount ?? payAmount);
        if (
            Math.abs(oldRemaining - newRemaining) > 0.0005 ||
            payment.status !== newStatus ||
            Boolean(payment.lowBalanceNotified) !== newLowBalanceNotified
        ) {
            bulkOps.push({
                updateOne: {
                    filter: { _id: payment._id },
                    update: {
                        $set: {
                            remainingAmount: newRemaining,
                            status: newStatus,
                            lowBalanceNotified: newLowBalanceNotified
                        }
                    }
                }
            });
        }
    }

    if (bulkOps.length > 0) {
        await Payment.bulkWrite(bulkOps, { ordered: false });
    }
};

/**
 * Automatically activates any 'scheduled' traites whose dueDate has arrived (dueDate <= today).
 * @param {String|ObjectId} [supplierId] Optional supplier filter
 */
const activateMaturedTraites = async (supplierId = null) => {
    const todayYMD = getTodayYMD();
    const filter = { type: 'traite', status: 'scheduled' };
    if (supplierId) filter.supplier = supplierId;

    const scheduledTraites = await Payment.find(filter).select('_id supplier type dueDate amount').lean();
    if (!scheduledTraites.length) return;

    const matured = scheduledTraites.filter((p) => !isTraiteScheduled(p, todayYMD));
    if (!matured.length) return;

    const supplierIds = new Set();
    const unlinkedIds = [];

    for (const p of matured) {
        if (p.supplier) {
            supplierIds.add(String(p.supplier));
        } else {
            unlinkedIds.push(p._id);
        }
    }

    if (unlinkedIds.length > 0) {
        await Payment.updateMany(
            { _id: { $in: unlinkedIds } },
            { $set: { status: 'active' } }
        );
    }

    for (const sid of supplierIds) {
        await recalculateSupplierPayments(sid);
    }
};

/**
 * Kept for backwards compatibility — delegates to full supplier recalculation.
 */
const applyInvoiceToPayments = async (supplierId) => {
    await recalculateSupplierPayments(supplierId);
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
    if (isTraiteScheduled(data)) {
        data.status = 'scheduled';
        data.remainingAmount = round3(data.amount);
    }

    const payment = await Payment.create(data);

    // Sync remaining balances across this supplier's payments & existing invoices
    if (payment.supplier) {
        await recalculateSupplierPayments(payment.supplier);
    }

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

    return await Payment.findById(payment._id)
        .populate('supplier', 'name matriculeFiscale')
        .populate('createdBy', 'name');
};

/**
 * Get all payments with optional filters.
 */
const getPayments = async (queryParams) => {
    // Automatically activate any scheduled traites whose dueDate has arrived
    await activateMaturedTraites();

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

    if (payment.supplier) {
        await recalculateSupplierPayments(payment.supplier._id || payment.supplier);
    }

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
    // Activate any traites that reached their due date today
    await activateMaturedTraites(supplierId);

    const todayYMD = getTodayYMD();

    const [payments, invoices] = await Promise.all([
        Payment.find({ supplier: supplierId, status: { $ne: 'cancelled' } })
            .populate('createdBy', 'name')
            .lean(),
        Invoice.find({ supplier: supplierId, status: { $ne: 'rejected' } })
            .populate('submittedBy', 'name')
            .lean()
    ]);

    // Separate matured payments (included in running balance) from scheduled traites (held aside until dueDate)
    const maturedPaymentEntries = [];
    const scheduledPaymentEntries = [];

    for (const p of payments) {
        const typeCode = p.type === 'cheque' ? 'CHQ' : p.type === 'traite' ? 'TRT' : 'VIR';
        const typeName = p.type === 'cheque' ? 'Chèque' : p.type === 'traite' ? 'Traite' : 'Virement';
        const scheduled = isTraiteScheduled(p, todayYMD);

        if (scheduled) {
            scheduledPaymentEntries.push({
                _id: p._id,
                date: p.dueDate || p.date,
                issueDate: p.date,
                dueDate: p.dueDate || null,
                type: typeCode,
                label: `${typeName} #${p.reference}${p.bank ? ` - ${p.bank}` : ''}`,
                reference: p.reference,
                debit: 0, // Does not enter running balance until dueDate arrives
                scheduledAmount: p.amount,
                credit: 0,
                balance: 0,
                status: 'scheduled',
                isScheduled: true,
                remainingAmount: p.amount,
                entryType: 'payment'
            });
        } else {
            maturedPaymentEntries.push({
                _id: p._id,
                date: p.type === 'traite' && p.dueDate ? p.dueDate : p.date,
                issueDate: p.date,
                dueDate: p.dueDate || null,
                type: typeCode,
                label: `${typeName} #${p.reference}${p.bank ? ` - ${p.bank}` : ''}`,
                reference: p.reference,
                debit: p.amount,   // Matured payment adds credit to our account
                credit: 0,
                status: p.status,
                isScheduled: false,
                remainingAmount: p.remainingAmount,
                entryType: 'payment'
            });
        }
    }

    // Map invoices as CREDIT entries (full TTC amount) + separate RS (Retenue à la Source) DEBIT entries
    const invoiceAndRsEntries = [];
    for (const i of invoices) {
        const invAmount = round3(i.amount);
        const rsAmt = round3(i.rsAmount || 0);
        const rsRate = Number(i.rsRate) || 0;

        invoiceAndRsEntries.push({
            _id: i._id,
            date: i.invoiceDate,
            type: 'FAC',
            label: `Facture ${i.supplierReference}`,
            reference: i.supplierReference,
            debit: 0,
            credit: invAmount, // Full invoice TTC stays untouched
            status: i.status,
            isScheduled: false,
            entryType: 'invoice',
            _sortGroup: 1,
            _sortRef: String(i.supplierReference || i._id)
        });

        if (rsAmt > 0) {
            invoiceAndRsEntries.push({
                _id: `${i._id}-rs`,
                date: i.invoiceDate,
                type: 'RS',
                label: `Retenue à la source (${rsRate}%) — Facture ${i.supplierReference}`,
                reference: i.supplierReference,
                rsRate,
                invoiceAmount: invAmount,
                debit: rsAmt, // Withheld by us (to pay to tax authority) — reduces balance owed to supplier
                credit: 0,
                status: i.status,
                isScheduled: false,
                entryType: 'rs',
                _sortGroup: 2,
                _sortRef: String(i.supplierReference || i._id)
            });
        }
    }

    // Merge matured entries and sort by date ascending; on same date keep FAC followed immediately by its RS
    const allMaturedEntries = [
        ...maturedPaymentEntries.map(e => ({ ...e, _sortGroup: 0, _sortRef: String(e.reference || e._id) })),
        ...invoiceAndRsEntries
    ].sort((a, b) => {
        const dateDiff = new Date(a.date) - new Date(b.date);
        if (dateDiff !== 0) return dateDiff;
        if (a._sortGroup === 0 && b._sortGroup !== 0) return -1;
        if (b._sortGroup === 0 && a._sortGroup !== 0) return 1;
        if (a._sortRef !== b._sortRef) return a._sortRef.localeCompare(b._sortRef);
        return a._sortGroup - b._sortGroup;
    });

    // Calculate running balance across matured entries only
    let runningBalance = 0;
    const ledger = allMaturedEntries.map(({ _sortGroup, _sortRef, ...entry }) => {
        runningBalance = round3(runningBalance + entry.debit - entry.credit);
        return { ...entry, balance: runningBalance };
    });

    // Sort scheduled traites by dueDate ascending and append with isScheduled: true
    scheduledPaymentEntries.sort((a, b) => new Date(a.date) - new Date(b.date));

    return [...ledger, ...scheduledPaymentEntries];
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
    const previousSupplierId = payment.supplier ? String(payment.supplier._id || payment.supplier) : null;

    const newType = data.type || payment.type;
    if (newType === 'virement' && Array.isArray(data.transfers) && data.transfers.length > 0) {
        const sumTransfers = data.transfers.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
        if (sumTransfers > 0) {
            data.amount = sumTransfers;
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

    const newSupplierId = payment.supplier ? String(payment.supplier._id || payment.supplier) : null;

    // If unlinked from any supplier, reset remaining balance to full amount
    if (!newSupplierId) {
        payment.remainingAmount = round3(payment.amount);
        if (payment.status !== 'cancelled') {
            payment.status = isTraiteScheduled(payment) ? 'scheduled' : 'active';
        }
    }

    await payment.save();

    // Recalculate supplier payment balances (both old and new supplier if changed)
    if (previousSupplierId && previousSupplierId !== newSupplierId) {
        await recalculateSupplierPayments(previousSupplierId);
    }
    if (newSupplierId) {
        await recalculateSupplierPayments(newSupplierId);
    }

    const updatedPayment = await Payment.findById(payment._id)
        .populate('supplier', 'name matriculeFiscale')
        .populate('createdBy', 'name');

    // Log activity
    await ActivityLog.create({
        entityType: 'payment',
        action: 'updated',
        paymentType: updatedPayment.type,
        invoiceRef: updatedPayment.reference,
        supplierName: updatedPayment.supplier ? updatedPayment.supplier.name : '—',
        amount: updatedPayment.amount,
        previousAmount: previousAmount,
        performedBy: user ? user.id : null,
        performedByName: user ? (user.name || user.email || 'Unknown') : 'System',
        paymentId: updatedPayment._id
    });

    return updatedPayment;
};

/**
 * Permanently delete a payment record.
 */
const deletePayment = async (id, user) => {
    const payment = await Payment.findById(id).populate('supplier', 'name');
    if (!payment) {
        throw new AppError('Payment not found', 404);
    }

    const supplierId = payment.supplier ? (payment.supplier._id || payment.supplier) : null;
    const paymentType = payment.type;
    const reference = payment.reference;
    const supplierName = payment.supplier ? payment.supplier.name : 'Unknown';
    const amount = payment.amount;

    await payment.deleteOne();

    if (supplierId) {
        await recalculateSupplierPayments(supplierId);
    }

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
    recalculateSupplierPayments,
    activateMaturedTraites,
    isTraiteScheduled,
    getSupplierLedger
};
