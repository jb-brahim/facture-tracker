const Invoice = require('../models/Invoice');
const Supplier = require('../models/Supplier');

/**
 * Get dashboard statistics
 * @returns {Object} Stats
 */
const getDashboardStats = async () => {
    // 1. Total Expenses
    const totalExpensesAgg = await Invoice.aggregate([
        {
            $group: {
                _id: null,
                total: { $sum: '$amount' }
            }
        }
    ]);
    const totalExpenses = totalExpensesAgg.length > 0 ? totalExpensesAgg[0].total : 0;

    // 2. Count Suppliers
    const supplierCount = await Supplier.countDocuments();

    // 3. Count Invoices
    const invoiceCount = await Invoice.countDocuments();

    // 4. Monthly Expenses (Last 12 months)
    const monthlyExpenses = await Invoice.aggregate([
        {
            $group: {
                _id: { month: '$month', year: '$year' },
                total: { $sum: '$amount' },
                count: { $sum: 1 }
            }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
        { $limit: 12 }
    ]);

    // 5. Site Breakdown
    const siteBreakdown = await Invoice.aggregate([
        { $match: { site: { $exists: true, $ne: null } } },
        {
            $lookup: {
                from: 'sites',
                localField: 'site',
                foreignField: '_id',
                as: 'siteInfo'
            }
        },
        { $unwind: '$siteInfo' },
        {
            $group: {
                _id: '$site',
                name: { $first: '$siteInfo.name' },
                total: { $sum: '$amount' }
            }
        },
        { $sort: { total: -1 } }
    ]);

    // 6. Recent Invoices (Limit 5)
    const recentInvoices = await Invoice.find()
        .populate('supplier', 'name')
        .sort({ createdAt: -1 })
        .limit(5);

    // 7. Recent Suppliers (Limit 5)
    const recentSuppliers = await Supplier.find()
        .sort({ createdAt: -1 })
        .limit(5);

    // 8. Exponential Smoothing / Linear Forecasting (Simple)
    let forecast = 0;
    if (monthlyExpenses.length >= 2) {
        const lastMonth = monthlyExpenses[monthlyExpenses.length - 1].total;
        const prevMonth = monthlyExpenses[monthlyExpenses.length - 2].total;
        const growthRate = (lastMonth - prevMonth) / (prevMonth || 1);
        forecast = lastMonth * (1 + growthRate);
    } else if (monthlyExpenses.length === 1) {
        forecast = monthlyExpenses[0].total; // Fallback
    }

    return {
        totalExpenses,
        supplierCount,
        invoiceCount,
        monthlyExpenses: monthlyExpenses.map(m => ({
            name: `${m._id.month}/${m._id.year}`,
            total: m.total
        })),
        siteBreakdown,
        recentInvoices,
        recentSuppliers,
        forecast: Math.round(forecast)
    };
};

module.exports = {
    getDashboardStats
};
