const Invoice = require('../models/Invoice');
const Supplier = require('../models/Supplier');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const { recalculateSupplierPayments } = require('./paymentService');
const { buildRSRows, RS_MIN_TTC_THRESHOLD } = require('./pdfService');
const AppError = require('../utils/AppError');

const round3 = (num) => Math.round((Number(num) || 0) * 1000) / 1000;

/**
 * Enforces Tunisian RS rule server-side:
 * Invoices with TTC (HT + TVA, excluding timbre) < 1,000 TND have no Retenue à la Source.
 */
const normalizeInvoiceRS = (data, fallback = {}) => {
    const merged = { ...fallback, ...data };
    const rows = buildRSRows(merged);
    const totalTtcWithoutTimbre = round3(rows.reduce((s, r) => s + r.ttc, 0));
    const timbre = Number(merged.timbre) || 0;
    const totalTtc = Number(merged.amount) > 0 ? round3(merged.amount) : round3(totalTtcWithoutTimbre + timbre);

    if (totalTtcWithoutTimbre < RS_MIN_TTC_THRESHOLD) {
        data.rsRate = 0;
        data.rsAmount = 0;
        data.netPayable = totalTtc;
    } else {
        const rsAmount = round3(rows.reduce((s, r) => s + r.rsAmount, 0));
        data.rsAmount = rsAmount;
        data.netPayable = round3(Math.max(0, totalTtc - rsAmount));
    }
};

/**
 * Create invoice
 * @param {Object} data 
 * @param {Object} user 
 * @returns {Object} Invoice
 */
const createInvoice = async (data, user) => {
    // 1. Get supplier to fetch matriculeFiscale and check existence
    const supplier = await Supplier.findById(data.supplier);
    if (!supplier) {
        throw new AppError('Supplier not found', 404);
    }

    // 2. Clean up empty strings for optional fields (FormData sends empty strings)
    const optionalFields = ['site', 'imageId', 'paymentDate', 'operationType', 'isConvention'];
    optionalFields.forEach(field => {
        if (data[field] === '' || data[field] === null) {
            delete data[field];
        }
    });

    // Parse JSON fields if they come as strings (from FormData)
    if (typeof data.vatDetails === 'string') {
        try {
            data.vatDetails = JSON.parse(data.vatDetails);
        } catch (e) {
            console.error('Failed to parse vatDetails', e);
        }
    }

    // 3. Set redundant fields and user
    data.matriculeFiscale = supplier.matriculeFiscale;
    data.submittedBy = user.id;

    // Enforce 1,000 TND RS threshold & TTC-based RS calculation
    normalizeInvoiceRS(data);

    // 4. Create Invoice
    const invoice = await Invoice.create(data);

    // 4. Update Supplier Total Amount and Invoice Count
    await Supplier.findByIdAndUpdate(data.supplier, {
        $inc: {
            totalAmount: data.amount,
            invoiceCount: 1
        },
        $set: {
            lastUsedAt: Date.now()
        }
    });

    // 5. Recalculate supplier payment balances against all invoices
    await recalculateSupplierPayments(data.supplier);

    // 6. Create Notification
    await Notification.create({
        message: `New invoice added: ${invoice.supplierReference} for ${supplier.name} (${data.amount})`,
        type: 'invoice'
    });

    // 7. Log activity
    await ActivityLog.create({
        action: 'created',
        invoiceRef: invoice.supplierReference,
        supplierName: supplier.name,
        amount: data.amount,
        previousAmount: null,
        performedBy: user.id,
        performedByName: user.name || 'Unknown',
        invoiceId: invoice._id
    });

    return invoice;
};

/**
 * Update invoice
 * @param {String} id 
 * @param {Object} data 
 * @returns {Object} Updated Invoice
 */
const updateInvoice = async (id, data, user) => {
    const oldInvoice = await Invoice.findById(id);
    if (!oldInvoice) {
        throw new AppError('Invoice not found', 404);
    }

    // Parse JSON fields if they come as strings
    if (typeof data.vatDetails === 'string') {
        try {
            data.vatDetails = JSON.parse(data.vatDetails);
        } catch (e) {
            console.error('Failed to parse vatDetails', e);
        }
    }

    // Enforce 1,000 TND RS threshold & TTC-based RS calculation
    normalizeInvoiceRS(data, oldInvoice.toObject());

    const amountDiff = (Number(data.amount) || oldInvoice.amount) - oldInvoice.amount;

    const invoice = await Invoice.findByIdAndUpdate(id, data, {
        new: true,
        runValidators: true
    }).populate('supplier');

    // Update Supplier if amount changed
    if (amountDiff !== 0) {
        await Supplier.findByIdAndUpdate(oldInvoice.supplier, {
            $inc: { totalAmount: amountDiff }
        });
    }

    // Recalculate payment balances for old and/or new supplier
    const oldSupplierId = oldInvoice.supplier ? String(oldInvoice.supplier) : null;
    const newSupplierId = invoice.supplier ? String(invoice.supplier._id || invoice.supplier) : null;
    if (oldSupplierId) {
        await recalculateSupplierPayments(oldSupplierId);
    }
    if (newSupplierId && newSupplierId !== oldSupplierId) {
        await recalculateSupplierPayments(newSupplierId);
    }

    // Create Notification
    await Notification.create({
        message: `Invoice updated: ${invoice.supplierReference} (${invoice.supplier.name})`,
        type: 'invoice'
    });

    // Log activity
    await ActivityLog.create({
        action: 'updated',
        invoiceRef: invoice.supplierReference,
        supplierName: invoice.supplier.name,
        amount: invoice.amount,
        previousAmount: oldInvoice.amount,
        performedBy: user ? user.id : null,
        performedByName: user ? (user.name || user.email || 'Unknown') : 'System',
        invoiceId: invoice._id
    });

    return invoice;
};

/**
 * Delete invoice
 * @param {String} id 
 * @returns {Boolean}
 */
const deleteInvoice = async (id, user) => {
    const invoice = await Invoice.findById(id);
    if (!invoice) {
        throw new AppError('Invoice not found', 404);
    }

    const supplierId = invoice.supplier;
    const amount = invoice.amount;
    const ref = invoice.supplierReference;

    await invoice.deleteOne();

    // Update Supplier: decrement count and total amount
    await Supplier.findByIdAndUpdate(supplierId, {
        $inc: {
            totalAmount: -amount,
            invoiceCount: -1
        }
    });

    // Recalculate payment balances now that this invoice is removed
    if (supplierId) {
        await recalculateSupplierPayments(supplierId);
    }

    // Fetch supplier name for notification
    const supplier = await Supplier.findById(supplierId);

    // Create Notification
    await Notification.create({
        message: `Invoice deleted: ${ref} (${supplier ? supplier.name : 'Unknown Supplier'})`,
        type: 'invoice'
    });

    // Log activity
    await ActivityLog.create({
        action: 'deleted',
        invoiceRef: ref,
        supplierName: supplier ? supplier.name : 'Unknown Supplier',
        amount: amount,
        previousAmount: null,
        performedBy: user ? user.id : null,
        performedByName: user ? (user.name || user.email || 'Unknown') : 'System',
        invoiceId: null
    });

    return true;
};

/**
 * Get all invoices with filtering and pagination
 * @param {Object} queryParams 
 * @returns {Array} Invoices
 */
const getInvoices = async (queryParams) => {
    let query;

    // Copy queryParams
    const reqQuery = { ...queryParams };

    // Fields to exclude
    const removeFields = ['select', 'sort', 'page', 'limit', 'search'];
    removeFields.forEach(param => delete reqQuery[param]);

    // FINDING RESOURCE
    let queryStr = JSON.stringify(reqQuery);
    queryStr = queryStr.replace(/\b(gt|gte|lt|lte|in)\b/g, match => `$${match}`);
    let finalQuery = JSON.parse(queryStr);

    // Global Search
    if (queryParams.search) {
        const searchRegex = new RegExp(queryParams.search, 'i');

        // 1. Find matching suppliers for the name
        const matchingSuppliers = await Supplier.find({ name: searchRegex }).select('_id');
        const supplierIds = matchingSuppliers.map(s => s._id);

        finalQuery.$or = [
            { supplierReference: searchRegex },
            { matriculeFiscale: searchRegex },
            { supplier: { $in: supplierIds } }
        ];

        // Also try to search by amount if the search term is a number
        const amountNum = parseFloat(queryParams.search);
        if (!isNaN(amountNum)) {
            finalQuery.$or.push({ amount: amountNum });
        }
    }

    query = Invoice.find(finalQuery)
        .populate('supplier', 'name matriculeFiscale')
        .populate('site', 'name')
        .populate('submittedBy', 'name')
        .populate('imageId', 'name contentType');

    // Sort
    if (queryParams.sort) {
        const sortBy = queryParams.sort.split(',').join(' ');
        query = query.sort(sortBy);
    } else {
        query = query.sort('-createdAt');
    }

    // Pagination
    const page = parseInt(queryParams.page, 10) || 1;
    const limit = parseInt(queryParams.limit, 10) || 10; // Default limit 10
    const startIndex = (page - 1) * limit;
    const total = await Invoice.countDocuments(finalQuery);

    // Global totals across all matching invoices (for RS & amount KPIs)
    const [agg] = await Invoice.aggregate([
        { $match: finalQuery },
        {
            $group: {
                _id: null,
                totalAmount: { $sum: { $ifNull: ['$amount', 0] } },
                totalRsAmount: { $sum: { $ifNull: ['$rsAmount', 0] } },
                totalNetPayable: { $sum: { $ifNull: ['$netPayable', 0] } }
            }
        }
    ]);

    query = query.skip(startIndex).limit(limit);

    // Executing query
    const results = await query;

    return {
        results,
        total,
        page,
        limit,
        summary: {
            totalAmount: Math.round((agg?.totalAmount || 0) * 1000) / 1000,
            totalRsAmount: Math.round((agg?.totalRsAmount || 0) * 1000) / 1000,
            totalNetPayable: Math.round((agg?.totalNetPayable || 0) * 1000) / 1000
        }
    };
};

module.exports = {
    createInvoice,
    updateInvoice,
    deleteInvoice,
    getInvoices
};

