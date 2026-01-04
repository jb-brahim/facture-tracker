const { createSite, getSites, getSite, updateSite, deleteSite } = require('../services/siteService');
const catchAsync = require('../utils/catchAsync');

// @desc    Get all sites
// @route   GET /api/v1/sites
// @access  Private
exports.getSites = catchAsync(async (req, res, next) => {
    const sites = await getSites();
    res.status(200).json({
        success: true,
        data: sites
    });
});

// @desc    Get single site
// @route   GET /api/v1/sites/:id
// @access  Private
exports.getSite = catchAsync(async (req, res, next) => {
    const site = await getSite(req.params.id);
    res.status(200).json({
        success: true,
        data: site
    });
});

// @desc    Create site
// @route   POST /api/v1/sites
// @access  Private (Admin)
exports.createSite = catchAsync(async (req, res, next) => {
    const site = await createSite(req.body);
    res.status(201).json({
        success: true,
        data: site
    });
});

// @desc    Update site
// @route   PATCH /api/v1/sites/:id
// @access  Private (Admin)
exports.updateSite = catchAsync(async (req, res, next) => {
    const site = await updateSite(req.params.id, req.body);
    res.status(200).json({
        success: true,
        data: site
    });
});

// @desc    Delete site
// @route   DELETE /api/v1/sites/:id
// @access  Private (Admin)
exports.deleteSite = catchAsync(async (req, res, next) => {
    await deleteSite(req.params.id);
    res.status(200).json({
        success: true,
        data: {}
    });
});
