require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const Notification = require('./models/Notification');
  const Invoice = require('./models/Invoice');
  const Supplier = require('./models/Supplier');

  // ALL notifications oldest first
  const notifs = await Notification.find({ type: 'invoice' }).sort({ createdAt: 1 });

  // All invoices currently in DB
  const currentInvoices = await Invoice.find({}).populate('supplier', 'name').lean();
  const currentRefs = new Set(currentInvoices.map(i => i.supplierReference + '||' + (i.supplier?._id?.toString() || '')));

  console.log('=== FULL TIMELINE — WHAT EXACTLY HAPPENED ===\n');

  let running = 0;
  let phase = '';

  notifs.forEach((n, i) => {
    const msg = n.message;
    const dateObj = new Date(n.createdAt);
    const date = dateObj.toLocaleDateString('fr-FR') + ' ' + dateObj.toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
    const amountMatch = msg.match(/\(([0-9]+(?:\.[0-9]+)?)\)/);
    const amount = amountMatch ? parseFloat(amountMatch[1]) : null;
    const refMatch = msg.match(/(?:added|updated|deleted):\s([^\s]+)/);
    const ref = refMatch ? refMatch[1] : '?';
    const supplierMatch = msg.match(/for ([^(]+?)(?:\s*\(|$)/);
    const supplier = supplierMatch ? supplierMatch[1].trim() : (msg.match(/\(([^)]+)\)$/) ? msg.match(/\(([^)]+)\)$/)[1] : '?');

    let action = '';
    if (msg.startsWith('New invoice')) { action = 'CREATED'; if(amount) running += amount; }
    else if (msg.startsWith('Invoice deleted')) { action = 'DELETED'; if(amount) running -= amount; }
    else { action = 'UPDATED'; }

    const runningStr = running.toFixed(3).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

    // Mark key events
    let marker = '';
    if (action === 'DELETED') marker = '  ⚠️  DELETION';
    if (running >= 950193.878 && phase !== 'OVER_TARGET') { phase = 'OVER_TARGET'; marker += '  🎯 FIRST HIT TARGET'; }
    if (i === notifs.length - 1) marker += '  ← LAST LOG ENTRY';

    console.log(`[${(i+1).toString().padStart(3)}] ${date} | ${action.padEnd(7)} | Ref: ${ref.padEnd(20)} | Supplier: ${supplier.padEnd(28)} | ${amount ? (action==='DELETED'?'-':'+') + amount.toFixed(3) : '(no amt)'.padStart(12)} | Total: ${runningStr} TND${marker}`);
  });

  console.log('\n=== GAP ANALYSIS — PEAK vs TODAY ===\n');

  const PEAK = 1060882.110;
  const TODAY = 930193.878;
  const GAP = PEAK - TODAY;

  console.log(`Peak (26/06/2026)    : ${PEAK.toFixed(3).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} TND`);
  console.log(`Today in DB          : ${TODAY.toFixed(3).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} TND`);
  console.log(`Missing amount       : ${GAP.toFixed(3).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} TND\n`);

  // Find notifications that were DELETIONS — list all with their invoice references
  const deletions = notifs.filter(n => n.message.startsWith('Invoice deleted'));
  console.log(`Total deletion events logged: ${deletions.length}`);
  console.log('\nDetailed deletion log:');
  deletions.forEach((n, i) => {
    const dateObj = new Date(n.createdAt);
    const date = dateObj.toLocaleDateString('fr-FR') + ' ' + dateObj.toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'});
    const amountMatch = n.message.match(/\(([0-9]+(?:\.[0-9]+)?)\)/);
    const amount = amountMatch ? amountMatch[1] : 'UNKNOWN';
    console.log(`  ${i+1}. ${date} → ${n.message.replace('Invoice deleted: ','')} | Amount: ${amount} TND`);
  });

  // Check: invoices created in notifications but no longer in DB
  console.log('\n=== INVOICES CREATED BUT NO LONGER IN DB (ghost invoices) ===\n');
  const createdNotifs = notifs.filter(n => n.message.startsWith('New invoice'));
  let ghostCount = 0;
  let ghostTotal = 0;
  for (const n of createdNotifs) {
    const refMatch = n.message.match(/New invoice added:\s([^\s]+)/);
    const ref = refMatch ? refMatch[1] : null;
    if (!ref) continue;
    const exists = currentInvoices.some(inv => inv.supplierReference === ref);
    if (!exists) {
      const amountMatch = n.message.match(/\(([0-9]+(?:\.[0-9]+)?)\)/);
      const amount = amountMatch ? parseFloat(amountMatch[1]) : 0;
      const dateObj = new Date(n.createdAt);
      const date = dateObj.toLocaleDateString('fr-FR') + ' ' + dateObj.toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'});
      const supplierMatch = n.message.match(/for (.+?)\s*\(/);
      const supplier = supplierMatch ? supplierMatch[1] : '?';
      console.log(`  DELETED: ${date} | Ref: ${ref.padEnd(22)} | Supplier: ${supplier.padEnd(28)} | Amount: ${amount.toFixed(3)} TND`);
      ghostCount++;
      ghostTotal += amount;
    }
  }
  if (ghostCount === 0) console.log('  None found.');
  console.log(`\n  Total ghost invoices: ${ghostCount}`);
  console.log(`  Total amount removed: ${ghostTotal.toFixed(3).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} TND`);
  console.log(`  This explains: ${((ghostTotal/GAP)*100).toFixed(1)}% of the gap`);

  await mongoose.disconnect();
}).catch(e => console.error('Error:', e.message));
