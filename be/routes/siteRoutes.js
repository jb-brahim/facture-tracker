const express = require('express');
const { getSites, getSite, createSite, updateSite, deleteSite } = require('../controllers/siteController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

router.use(protect); // All routes protected

router.route('/')
    .get(getSites)
    .post(createSite);

router.route('/:id')
    .get(getSite)
    .patch(authorize('accountant'), updateSite)
    .delete(authorize('accountant'), deleteSite);

module.exports = router;
