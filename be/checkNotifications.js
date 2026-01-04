const mongoose = require('mongoose');
const Notification = require('./models/Notification');
const dotenv = require('dotenv');

dotenv.config();

async function run() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB Atlas');
        const count = await Notification.countDocuments();
        console.log('Notification count:', count);
        if (count > 0) {
            const lastNotifs = await Notification.find().sort({ createdAt: -1 }).limit(5);
            console.log('Last 5 notifications:', lastNotifs);
        }
    } catch (err) {
        console.error(err);
    } finally {
        mongoose.connection.close();
        process.exit(0);
    }
}

run();
