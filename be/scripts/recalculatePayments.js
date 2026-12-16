const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const Payment = require('../models/Payment');
const Invoice = require('../models/Invoice');
require('../models/Supplier');
const { recalculateSupplierPayments, isTraiteScheduled } = require('../services/paymentService');

const round3 = (num) => Math.round((Number(num) || 0) * 1000) / 1000;

const getEffectiveDate = (p) => {
    if (p.type === 'traite' && p.dueDate) return new Date(p.dueDate).getTime();
    return new Date(p.date || p.createdAt || 0).getTime();
};

async function main() {
    const apply = process.argv.includes('--apply');

    if (!process.env.MONGO_URI) {
        console.error('MONGO_URI is not set in be/.env');
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log(`Connected to MongoDB (${apply ? 'APPLY MODE' : 'DRY-RUN MODE'})`);

    const allPayments = await Payment.find({ status: { $ne: 'cancelled' } })
        .populate('supplier', 'name')
        .lean();

    const bySupplier = new Map();
    const unlinked = [];
    for (const p of allPayments) {
        if (!p.supplier) {
            unlinked.push(p);
            continue;
        }
        const sid = String(p.supplier._id);
        if (!bySupplier.has(sid)) {
            bySupplier.set(sid, { name: p.supplier.name, payments: [] });
        }
        bySupplier.get(sid).payments.push(p);
    }

    const changes = [];
    for (const [sid, group] of bySupplier.entries()) {
        const invoices = await Invoice.find({ supplier: sid, status: { $ne: 'rejected' } })
            .select('amount rsAmount')
            .lean();
        let remainingToCover = round3(
            invoices.reduce(
                (sum, inv) => sum + Math.max(0, round3((Number(inv.amount) || 0) - (Number(inv.rsAmount) || 0))),
                0
            )
        );

        const scheduled = group.payments.filter((p) => isTraiteScheduled(p));
        const matured = group.payments
            .filter((p) => !isTraiteScheduled(p))
            .sort((a, b) => {
                const diff = getEffectiveDate(a) - getEffectiveDate(b);
                if (diff !== 0) return diff;
                return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
            });

        for (const p of scheduled) {
            const payAmount = round3(p.amount);
            const oldRemaining = round3(p.remainingAmount ?? payAmount);
            if (Math.abs(oldRemaining - payAmount) > 0.0005 || p.status !== 'scheduled') {
                changes.push({
                    supplier: group.name,
                    ref: p.reference,
                    dueDate: p.dueDate ? new Date(p.dueDate).toISOString().slice(0, 10) : '—',
                    amount: payAmount,
                    oldRem: oldRemaining,
                    newRem: payAmount,
                    oldStatus: p.status,
                    newStatus: 'scheduled',
                });
            }
        }

        for (const p of matured) {
            const payAmount = round3(p.amount);
            const deduction = Math.min(payAmount, remainingToCover);
            const newRemaining = round3(Math.max(0, payAmount - deduction));
            remainingToCover = round3(Math.max(0, remainingToCover - deduction));
            const newStatus = newRemaining <= 0 ? 'depleted' : 'active';

            const oldRemaining = round3(p.remainingAmount ?? payAmount);
            if (Math.abs(oldRemaining - newRemaining) > 0.0005 || p.status !== newStatus) {
                changes.push({
                    supplier: group.name,
                    ref: p.reference,
                    dueDate: p.dueDate ? new Date(p.dueDate).toISOString().slice(0, 10) : '—',
                    amount: payAmount,
                    oldRem: oldRemaining,
                    newRem: newRemaining,
                    oldStatus: p.status,
                    newStatus,
                });
            }
        }
    }

    for (const p of unlinked) {
        const payAmount = round3(p.amount);
        const newStatus = isTraiteScheduled(p) ? 'scheduled' : 'active';
        const oldRemaining = round3(p.remainingAmount ?? payAmount);
        if (Math.abs(oldRemaining - payAmount) > 0.0005 || p.status !== newStatus) {
            changes.push({
                supplier: '(No supplier)',
                ref: p.reference,
                dueDate: p.dueDate ? new Date(p.dueDate).toISOString().slice(0, 10) : '—',
                amount: payAmount,
                oldRem: oldRemaining,
                newRem: payAmount,
                oldStatus: p.status,
                newStatus,
            });
        }
    }

    console.log(`Total non-cancelled payments scanned: ${allPayments.length} across ${bySupplier.size} suppliers`);
    console.log(`Payments needing resync: ${changes.length}`);
    if (changes.length > 0) {
        console.table(changes);
    }

    if (apply && changes.length > 0) {
        for (const sid of bySupplier.keys()) {
            await recalculateSupplierPayments(sid, { notify: false });
        }
        for (const p of unlinked) {
            const newStatus = isTraiteScheduled(p) ? 'scheduled' : 'active';
            await Payment.updateOne(
                { _id: p._id },
                { $set: { remainingAmount: round3(p.amount), status: newStatus } }
            );
        }
        console.log(`Recalculated payments for ${bySupplier.size} suppliers successfully.`);
    } else if (!apply) {
        console.log('Dry-run complete. No database records were modified. Pass --apply to write changes.');
    }

    await mongoose.disconnect();
}

main().catch(async (err) => {
    console.error('Resync failed:', err);
    try { await mongoose.disconnect(); } catch {}
    process.exit(1);
});
