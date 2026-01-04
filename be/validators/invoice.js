const Joi = require('joi');

const createInvoice = {
    body: Joi.object().keys({
        supplier: Joi.string().required(), // ObjectId as string
        amount: Joi.number().required().min(0),
        invoiceDate: Joi.date().required(),
        supplierReference: Joi.string().required(),
        // Tej Certificate Fields
        preTaxAmount: Joi.number().min(0),
        vatRate: Joi.number().min(0),
        vatAmount: Joi.number().min(0),
        rsRate: Joi.number().min(0),
        rsAmount: Joi.number().min(0),
        netPayable: Joi.number().min(0),
        paymentDate: Joi.date(),
        operationType: Joi.string(),
        isConvention: Joi.boolean(),
        // matriculeFiscale is fetched from supplier usually, but if sent from frontend:
        // matriculeFiscale: Joi.string().required(), 
        // We will validate logic in service/controller
    }),
};

const updateInvoice = {
    params: Joi.object().keys({
        id: Joi.string().required(),
    }),
    body: Joi.object().keys({
        amount: Joi.number().min(0),
        invoiceDate: Joi.date(),
        supplierReference: Joi.string(),
    }).min(1),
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
