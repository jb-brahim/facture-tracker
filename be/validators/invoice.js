const Joi = require('joi');

const createInvoice = {
    body: Joi.object().keys({
        supplier: Joi.string().required(), // ObjectId as string
        amount: Joi.number().min(0).required(),
        invoiceDate: Joi.date().required(),
        supplierReference: Joi.string().required(),
        site: Joi.string().allow('', null).optional(), // Optional construction site
        imageId: Joi.string().allow('', null).optional(), // Optional image reference
        // Tej Certificate Fields
        preTaxAmount: Joi.number().min(0).optional(),
        vatRate: Joi.number().min(0).optional(),
        vatAmount: Joi.number().min(0).optional(),
        rsRate: Joi.number().min(0).optional(),
        rsAmount: Joi.number().min(0).optional(),
        netPayable: Joi.number().min(0).optional(),
        paymentDate: Joi.date().optional(),
        operationType: Joi.string().allow('', null).optional(),
        isConvention: Joi.boolean().optional(),
        // Multiple VAT support
        vatDetails: Joi.alternatives().try(Joi.array(), Joi.string().allow('', null)).optional(),
        timbre: Joi.number().min(0).allow('', null).optional(),
        // matriculeFiscale is fetched from supplier usually, but if sent from frontend:
        // matriculeFiscale: Joi.string().required(), 
        // We will validate logic in service/controller
    }).options({ convert: true }), // Enable automatic type conversion from strings
};

const updateInvoice = {
    params: Joi.object().keys({
        id: Joi.string().required(),
    }),
    body: Joi.object().keys({
        amount: Joi.number().min(0),
        invoiceDate: Joi.date(),
        supplierReference: Joi.string(),
        vatDetails: Joi.alternatives().try(Joi.array(), Joi.string().allow('', null)).optional(),
        timbre: Joi.number().min(0).allow('', null).optional(),
        preTaxAmount: Joi.number().min(0).optional(),
        vatRate: Joi.number().min(0).optional(),
        vatAmount: Joi.number().min(0).optional(),
        rsRate: Joi.number().min(0).optional(),
        rsAmount: Joi.number().min(0).optional(),
        netPayable: Joi.number().min(0).optional(),
    }).min(1).options({ convert: true }),
};

const getInvoice = {
    params: Joi.object().keys({
        id: Joi.string().required(),
    }),
};

module.exports = {
    createInvoice,
    updateInvoice,
    getInvoice,
};
