const Supplier = require('../models/Supplier');
const Notification = require('../models/Notification');
const Invoice = require('../models/Invoice');
const AppError = require('../utils/AppError');

/**
 * Create a new supplier
 * @param {Object} data 
 * @returns {Object} New Supplier
 */
const createSupplier = async (data) => {
    const { name, matriculeFiscale } = data;

    // Check if duplicate matricule
    const exists = await Supplier.findOne({ matriculeFiscale });
    if (exists) {
        throw new AppError('Supplier with this fiscal ID already exists', 400);
    }

    const supplier = await Supplier.create(data);

    // Create Notification
    await Notification.create({
        message: `New supplier added: ${supplier.name}`,
        type: 'supplier'
    });

    return supplier;
};

/**
 * Get all suppliers
 * @returns {Array} List of suppliers
 */
const getSuppliers = async () => {
    return await Supplier.find().sort({ createdAt: -1 });
};

/**
 * Get single supplier
 * @param {String} id
 * @returns {Object} Supplier
 */
const getSupplier = async (id) => {
    const supplier = await Supplier.findById(id);
    if (!supplier) {
        throw new AppError('No supplier found with that ID', 404);
    }
    return supplier;
};

/**
 * Update supplier
 * @param {String} id 
 * @param {Object} data 
 * @returns {Object} Updated Supplier
 */
const updateSupplier = async (id, data) => {
    console.log('--- UPDATE SUPPLIER SERVICE START ---');
    console.log('ID:', id);
    console.log('Data:', data);
    try {
        const supplier = await Supplier.findById(id);
        if (!supplier) {
            console.log('Supplier not found in DB for ID:', id);
            throw new AppError('No supplier found with that ID', 404);
        }

        // Check duplicate matriculeFiscale if it's being changed
        if (data.matriculeFiscale && data.matriculeFiscale !== supplier.matriculeFiscale) {
            const existing = await Supplier.findOne({ 
                matriculeFiscale: data.matriculeFiscale, 
                _id: { $ne: id } 
            });
            if (existing) {
                console.log('Duplicate matriculeFiscale detected:', data.matriculeFiscale);
                throw new AppError('Supplier with this fiscal ID already exists', 400);
            }
            
            // Update all invoices of this supplier to the new matriculeFiscale
            console.log('Updating invoices matriculeFiscale for supplier:', id);
            await Invoice.updateMany(
                { supplier: id },
                { $set: { matriculeFiscale: data.matriculeFiscale } }
            );
            
            supplier.matriculeFiscale = data.matriculeFiscale;
        }

        if (data.name !== undefined) supplier.name = data.name;
        if (data.contactInfo !== undefined) supplier.contactInfo = data.contactInfo;

        await supplier.save();
        console.log('Supplier updated successfully in DB:', supplier.name);
        return supplier;
    } catch (error) {
        console.error('Supplier update service error:', error);
        throw error;
    }
};

/**
 * Delete supplier
 * @param {String} id 
 */
const deleteSupplier = async (id) => {
    const supplier = await Supplier.findByIdAndDelete(id);
    if (!supplier) {
        throw new AppError('No supplier found with that ID', 404);
    }
    return supplier;
};

module.exports = {
    createSupplier,
    getSuppliers,
    getSupplier,
    updateSupplier,
    deleteSupplier
};
