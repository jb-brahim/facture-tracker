const mongoose = require('mongoose');
const Notification = require('./models/Notification');
const dotenv = require('dotenv');

dotenv.config();

async function run() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB Atlas');
        const notif = await Notification.create({
            message: 'System Check: Notification synchronization link established.',
            type: 'invoice'
        });
        console.log('Created test notification:', notif);
    } catch (err) {
        console.error(err);
    } finally {
        mongoose.connection.close();
        process.exit(0);
    }
}

run();
