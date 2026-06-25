const Supplier = require('../models/Supplier');
const Notification = require('../models/Notification');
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
        const supplier = await Supplier.findByIdAndUpdate(id, data, {
            new: true,
            runValidators: true
        });
        if (!supplier) {
            console.log('Supplier not found in DB for ID:', id);
            throw new AppError('No supplier found with that ID', 404);
        }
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
