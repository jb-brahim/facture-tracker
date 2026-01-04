const Site = require('../models/Site');
const Invoice = require('../models/Invoice');
const AppError = require('../utils/AppError');

/**
 * Create a new construction site
 * @param {Object} data 
 * @returns {Object} Site
 */
const createSite = async (data) => {
    return await Site.create(data);
};

/**
 * Get all sites with their summary (invoice count and total amount)
 * @returns {Array} Sites with summaries
 */
const getSites = async () => {
    const sites = await Site.find().lean();

    // For each site, calculate summary stats from invoices
    const sitesWithSummary = await Promise.all(sites.map(async (site) => {
        const stats = await Invoice.aggregate([
            { $match: { site: site._id } },
            {
                $group: {
                    _id: null,
                    totalAmount: { $sum: '$amount' },
                    invoiceCount: { $sum: 1 }
                }
            }
        ]);

        return {
            ...site,
            totalAmount: stats.length > 0 ? stats[0].totalAmount : 0,
            invoiceCount: stats.length > 0 ? stats[0].invoiceCount : 0
        };
    }));

    return sitesWithSummary;
};

/**
 * Get a single site by ID with its summary and invoices
 * @param {String} id 
 * @returns {Object} Site with summary and invoices
 */
const getSite = async (id) => {
    const site = await Site.findById(id).lean();
    if (!site) {
        throw new AppError('Site not found', 404);
    }

    const invoices = await Invoice.find({ site: id })
        .populate('supplier', 'name matriculeFiscale')
        .sort('-invoiceDate');

    const totalAmount = invoices.reduce((sum, inv) => sum + inv.amount, 0);

    return {
        ...site,
        totalAmount,
        invoiceCount: invoices.length,
        invoices
    };
};

/**
 * Update a site
 * @param {String} id 
 * @param {Object} data 
 * @returns {Object} Updated Site
 */
const updateSite = async (id, data) => {
    const site = await Site.findByIdAndUpdate(id, data, {
        new: true,
        runValidators: true
    });

    if (!site) {
        throw new AppError('Site not found', 404);
    }

    return site;
};

/**
 * Delete a site
 * @param {String} id 
 * @returns {Boolean}
 */
const deleteSite = async (id) => {
    const site = await Site.findById(id);
    if (!site) {
        throw new AppError('Site not found', 404);
    }

    // Check if site has invoices before deleting (optional - or just nullify them)
    // For now, let's just delete the site. Invoices will remain but their site ref will be invalid/null in lookups.
    await site.deleteOne();
    return true;
};

module.exports = {
    createSite,
    getSites,
    getSite,
    updateSite,
    deleteSite
};
