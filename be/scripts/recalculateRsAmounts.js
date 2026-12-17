const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const Invoice = require('../models/Invoice');
const { buildRSRows, RS_MIN_TTC_THRESHOLD } = require('../services/pdfService');

const round3 = (num) => Math.round((Number(num) || 0) * 1000) / 1000;

async function main() {
    const apply = process.argv.includes('--apply');

    if (!process.env.MONGO_URI) {
        console.error('MONGO_URI is not set in be/.env');
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log(`Connected to MongoDB (${apply ? 'APPLY MODE' : 'DRY-RUN MODE'})`);

    const invoices = await Invoice.find({}).lean();
    console.log(`Total invoices scanned: ${invoices.length}`);

    const ops = [];
    const previews = [];
    let skippedInvalid = 0;
    let exemptUnder1000 = 0;

    for (const inv of invoices) {
        const rows = buildRSRows(inv);
        const rowsTtc = round3(rows.reduce((sum, r) => sum + r.ttc, 0));
        const isExempt = rowsTtc < RS_MIN_TTC_THRESHOLD;
        if (isExempt) exemptUnder1000++;

        const newRsRate = isExempt ? 0 : (Number(inv.rsRate) || 0);
        const newRsAmount = isExempt ? 0 : round3(rows.reduce((sum, r) => sum + r.rsAmount, 0));
        const timbre = Number(inv.timbre) || 0;
        const totalTtc = Number(inv.amount) > 0 ? round3(inv.amount) : round3(rowsTtc + timbre);
        const newNetPayable = round3(Math.max(0, totalTtc - newRsAmount));

        if (!Number.isFinite(newRsAmount) || !Number.isFinite(newNetPayable) || newRsAmount < 0) {
            skippedInvalid++;
            continue;
        }

        const oldRsRate = Number(inv.rsRate) || 0;
        const oldRsAmount = round3(inv.rsAmount || 0);
        const oldNetPayable = round3(inv.netPayable || 0);

        const rateChanged = Math.abs(oldRsRate - newRsRate) > 0.0005;
        const rsChanged = Math.abs(oldRsAmount - newRsAmount) > 0.0005;
        const netChanged = Math.abs(oldNetPayable - newNetPayable) > 0.0005;

        if (rateChanged || rsChanged || netChanged) {
            ops.push({
                updateOne: {
                    filter: { _id: inv._id },
                    update: {
                        $set: {
                            rsRate: newRsRate,
                            rsAmount: newRsAmount,
                            netPayable: newNetPayable,
                        },
                    },
                },
            });

            if (previews.length < 15) {
                previews.push({
                    ref: inv.supplierReference,
                    ttcNoTimbre: rowsTtc,
                    oldRate: oldRsRate,
                    newRate: newRsRate,
                    oldRs: oldRsAmount,
                    newRs: newRsAmount,
                    newNet: newNetPayable,
                });
            }
        }
    }

    console.log(`Invoices exempt (< 1,000 TND TTC): ${exemptUnder1000}`);
    console.log(`Invoices needing update: ${ops.length} (skipped invalid: ${skippedInvalid})`);
    console.log('Sample changes:');
    console.table(previews);

    if (apply && ops.length > 0) {
        const result = await Invoice.bulkWrite(ops, { ordered: false });
        console.log(`Updated ${result.modifiedCount} / ${ops.length} invoices successfully.`);
    } else if (!apply) {
        console.log('Dry-run complete. No database records were modified. Pass --apply to write changes.');
    } else {
        console.log('Nothing to update — all invoices are already up to date.');
    }

    await mongoose.disconnect();
}

main().catch(async (err) => {
    console.error('Migration failed:', err);
    try { await mongoose.disconnect(); } catch {}
    process.exit(1);
});
