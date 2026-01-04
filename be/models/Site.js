const mongoose = require('mongoose');

const SiteSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please add a site name'],
        unique: true,
        trim: true
    },
    location: {
        type: String,
        trim: true
    },
    description: {
        type: String
    },
    status: {
        type: String,
        enum: ['active', 'completed'],
        default: 'active'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Site', SiteSchema);
