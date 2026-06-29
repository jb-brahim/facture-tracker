require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const Notification = require('./models/Notification');
  const ActivityLog = require('./models/ActivityLog');
  const Invoice = require('./models/Invoice');

  // Clear existing activity logs first to avoid duplicates on re-run
  await ActivityLog.deleteMany({});
  console.log('Cleared existing activity logs.');

  // Get all invoice notifications oldest-first
  const notifs = await Notification.find({ type: 'invoice' }).sort({ createdAt: 1 });
  console.log(`Found ${notifs.length} invoice notifications to migrate.`);

  const logsToInsert = [];
  const createdAmountMap = new Map(); // Keep track of created amounts to resolve deleted amounts

  for (const n of notifs) {
    const msg = n.message;
    const date = n.createdAt;

    // Parse amount
    const amountMatch = msg.match(/\(([0-9]+(?:\.[0-9]+)?)\)/);
    let amount = amountMatch ? parseFloat(amountMatch[1]) : 0;

    // Parse invoice reference
    const refMatch = msg.match(/(?:added|updated|deleted):\s([^\s]+)/);
    const ref = refMatch ? refMatch[1] : 'UNKNOWN';

    // Parse supplier name
    const supplierMatch = msg.match(/for ([^(]+?)(?:\s*\(|$)/);
    let supplierName = 'Unknown';
    if (supplierMatch) {
      supplierName = supplierMatch[1].trim();
    } else {
      const altMatch = msg.match(/\(([^)]+)\)$/);
      if (altMatch) {
        supplierName = altMatch[1].trim();
      }
    }

    let action = 'updated';
    let previousAmount = null;

    if (msg.startsWith('New invoice')) {
      action = 'created';
      createdAmountMap.set(ref, amount);
    } else if (msg.startsWith('Invoice deleted')) {
      action = 'deleted';
      // Try to resolve the deleted amount from our map of created ones
      if (createdAmountMap.has(ref)) {
        amount = createdAmountMap.get(ref);
      } else {
        amount = 0;
      }
    } else if (msg.startsWith('Invoice updated')) {
      action = 'updated';
      // If we know the previous amount, we can set it
      if (createdAmountMap.has(ref)) {
        previousAmount = createdAmountMap.get(ref);
      }
      // Update the map with the new amount if we can find it (though updates in notifications usually don't have amounts)
    }

    logsToInsert.push({
      action,
      invoiceRef: ref,
      supplierName,
      amount,
      previousAmount,
      performedByName: 'System (Imported)',
      createdAt: date
    });
  }

  if (logsToInsert.length > 0) {
    await ActivityLog.insertMany(logsToInsert);
    console.log(`Successfully migrated ${logsToInsert.length} logs to ActivityLog collection!`);
  } else {
    console.log('No logs to migrate.');
  }

  await mongoose.disconnect();
}).catch(e => console.error('Migration Error:', e.message));
