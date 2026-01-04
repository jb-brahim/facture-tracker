const Joi = require('joi');

const createSupplier = {
    body: Joi.object().keys({
        name: Joi.string().required(),
        matriculeFiscale: Joi.string().required(),
        contactInfo: Joi.string().allow('').optional(),
    }),
};

const updateSupplier = {
    params: Joi.object().keys({
        id: Joi.string().required(), // You might want to validate MongoDB ObjectId validity here if strict
    }),
    body: Joi.object().keys({
        name: Joi.string(),
        matriculeFiscale: Joi.string(),
        contactInfo: Joi.string().allow('').optional(),
    }).min(1),
};

const getSupplier = {
    params: Joi.object().keys({
        id: Joi.string().required(),
    }),
};

module.exports = {
    createSupplier,
    updateSupplier,
    getSupplier,
};
