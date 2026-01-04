const mongoose = require('mongoose');
const Invoice = require('./models/Invoice');
const dotenv = require('dotenv');

dotenv.config();

async function run() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB Atlas');
        const result = await Invoice.updateMany({ status: { $exists: false } }, { status: 'pending' });
        console.log('Updated invoices:', result.modifiedCount);
    } catch (err) {
        console.error(err);
    } finally {
        mongoose.connection.close();
        process.exit(0);
    }
}

run();
