const PDFDocument = require('pdfkit');

const DEFAULT_PAYER = {
    idType: 'Matricule fiscal',
    id: process.env.COMPANY_MF || '1770795P',
    name: process.env.COMPANY_NAME || 'SOCIETE SALHI DE BATIMENT SOSAB',
    address: process.env.COMPANY_ADDRESS || '000 RTE SBZ KM 1 NOZHA REGUEB 9170',
    activity: process.env.COMPANY_ACTIVITY || 'TRAVAUX PUBLICS',
    city: process.env.COMPANY_CITY || 'Regueb',
};

const TEJ_DEFAULT_OPERATION_1PCT =
    "Montants égaux ou supérieurs à 1.000 D y compris la TVA au titre des acquisitions des marchandises, matériel, équipements et de services, auprès des personnes physiques et des personnes morales soumises à l'IS au taux de 15%";

const round3 = (num) => Math.round((Number(num) || 0) * 1000) / 1000;

const formatMoney = (num) => {
    const val = round3(num);
    const [intPart, decPart] = val.toFixed(3).split('.');
    const withSpaces = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return `${withSpaces}.${decPart}`;
};

const formatDate = (dateInput) => {
    if (!dateInput) return '—';
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return '—';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
};

const getOperationLabel = (invoice, rsRate) => {
    const op = (invoice.operationType || '').trim();
    if (!op || op === 'Acquisitions des marchandises') {
        if (Number(rsRate) === 1) {
            return TEJ_DEFAULT_OPERATION_1PCT;
        }
        return op || 'Acquisitions des marchandises, matériel, équipements et services';
    }
    return op;
};

const RS_MIN_TTC_THRESHOLD = 1000;

/**
 * Computes per-VAT-rate RS rows matching Tunisian TEJ rules:
 * - RS only applies when Montant TTC (HT + TVA, excluding timbre) >= 1,000 TND.
 * - Below 1,000 TND TTC, RS is 0 (exempt).
 */
const buildRSRows = (invoice) => {
    const rawRsRate = Number(invoice.rsRate) || 0;
    let vatDetails = Array.isArray(invoice.vatDetails) && invoice.vatDetails.length > 0
        ? invoice.vatDetails
        : null;

    if (!vatDetails) {
        const preTax = Number(invoice.preTaxAmount) || 0;
        const vatAmt = Number(invoice.vatAmount) || 0;
        const vatRate = Number(invoice.vatRate) || 0;
        if (preTax === 0 && vatAmt === 0 && Number(invoice.amount) > 0) {
            const timbre = Number(invoice.timbre) || 0;
            const ttcWithoutTimbre = Math.max(0, round3(Number(invoice.amount) - timbre));
            const derivedHt = vatRate > 0 ? round3(ttcWithoutTimbre / (1 + vatRate / 100)) : ttcWithoutTimbre;
            const derivedVat = round3(ttcWithoutTimbre - derivedHt);
            vatDetails = [{ base: derivedHt, rate: vatRate, amount: derivedVat }];
        } else {
            vatDetails = [{ base: preTax, rate: vatRate, amount: vatAmt }];
        }
    }

    const parsedRows = vatDetails.map((detail) => {
        const ht = round3(detail.base);
        const rate = Number(detail.rate) || 0;
        const vat = detail.amount !== undefined && detail.amount !== null && detail.amount !== ''
            ? round3(detail.amount)
            : round3((ht * rate) / 100);
        const ttc = round3(ht + vat);
        return { ht, vat, ttc };
    });

    const totalTtcWithoutTimbre = round3(parsedRows.reduce((s, r) => s + r.ttc, 0));
    const effectiveRsRate = totalTtcWithoutTimbre >= RS_MIN_TTC_THRESHOLD ? rawRsRate : 0;
    const operationLabel = getOperationLabel(invoice, effectiveRsRate);

    return parsedRows.map(({ ht, vat, ttc }) => {
        const tvaRetenue = 0;
        const rsAmount = effectiveRsRate > 0 ? round3((ttc * effectiveRsRate) / 100) : 0;
        const montantServi = round3(ttc - rsAmount - tvaRetenue);

        return {
            nature: operationLabel,
            ht,
            vat,
            ttc,
            tvaRetenue,
            rsRate: effectiveRsRate,
            rsAmount,
            montantServi,
        };
    });
};

const drawKeyValueSection = (doc, title, rows, startX, startY, totalWidth) => {
    const labelWidth = 175;
    const valueWidth = totalWidth - labelWidth;
    const headerHeight = 20;
    const padX = 6;
    const padY = 5;
    let y = startY;

    // Section title bar
    doc
        .save()
        .fillColor('#DCE3F0')
        .rect(startX, y, totalWidth, headerHeight)
        .fill()
        .strokeColor('#4B5563')
        .lineWidth(0.7)
        .rect(startX, y, totalWidth, headerHeight)
        .stroke()
        .restore();

    doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor('#111827')
        .text(title, startX, y + 5, { width: totalWidth, align: 'center' });

    y += headerHeight;

    rows.forEach(([label, value]) => {
        const safeVal = value ? String(value) : '—';
        doc.font('Helvetica-Bold').fontSize(8.5);
        const labelH = doc.heightOfString(label, { width: labelWidth - padX * 2 });
        doc.font('Helvetica').fontSize(8.5);
        const valH = doc.heightOfString(safeVal, { width: valueWidth - padX * 2 });
        const rowH = Math.max(19, Math.max(labelH, valH) + padY * 2);

        doc
            .save()
            .strokeColor('#4B5563')
            .lineWidth(0.6)
            .rect(startX, y, labelWidth, rowH)
            .stroke()
            .rect(startX + labelWidth, y, valueWidth, rowH)
            .stroke()
            .restore();

        doc
            .font('Helvetica-Bold')
            .fontSize(8.5)
            .fillColor('#111827')
            .text(label, startX + padX, y + padY, { width: labelWidth - padX * 2 });

        doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor('#111827')
            .text(safeVal, startX + labelWidth + padX, y + padY, { width: valueWidth - padX * 2 });

        y += rowH;
    });

    return y;
};

/**
 * Generates an RS (Retenue à la Source) Certificate PDF aligned with Tunisian TEJ format
 * @param {Object} invoice Invoice object with populated supplier and site
 * @returns {Promise<Buffer>} PDF Buffer
 */
exports.generateRSCertificate = async (invoice) => {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 35, size: 'A4', bufferPages: true });
        const buffers = [];
        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        const margin = 35;
        const pageWidth = doc.page.width;
        const pageHeight = doc.page.height;
        const contentWidth = pageWidth - margin * 2; // ~525.28 pt

        // --- Top Header ---
        doc
            .font('Helvetica')
            .fontSize(9)
            .fillColor('#111827')
            .text('RÉPUBLIQUE TUNISIENNE', margin, 32)
            .text('MINISTÈRE DES FINANCES', margin, 44);

        doc
            .font('Helvetica-Bold')
            .fontSize(11)
            .fillColor('#111827')
            .text('CERTIFICAT DE RETENUE À LA SOURCE', margin, 68, {
                width: contentWidth,
                align: 'center',
            })
            .fontSize(9.5)
            .text(
                "AU TITRE DE LA TVA ET DE L'IMPÔT SUR LE REVENU OU DE L'IMPÔT SUR LES SOCIÉTÉS",
                margin,
                84,
                { width: contentWidth, align: 'center' }
            );

        // --- Metadata Grid (4 columns, matching TEJ) ---
        let y = 108;
        const metaCols = [
            { label: 'Créé le', value: formatDate(new Date()), width: contentWidth * 0.25 },
            { label: 'Numéro chez le déclarant', value: invoice.supplierReference || '—', width: contentWidth * 0.27 },
            {
                label: 'Exercice de facturation',
                value: String(invoice.year || (invoice.invoiceDate ? new Date(invoice.invoiceDate).getFullYear() : new Date().getFullYear())),
                width: contentWidth * 0.24,
            },
            {
                label: 'Date de paiement',
                value: formatDate(invoice.paymentDate || invoice.invoiceDate),
                width: contentWidth * 0.24,
            },
        ];

        const metaHeaderH = 19;
        const metaValH = 20;
        let xCursor = margin;
        metaCols.forEach((col) => {
            doc
                .save()
                .fillColor('#F3F4F6')
                .rect(xCursor, y, col.width, metaHeaderH)
                .fill()
                .strokeColor('#4B5563')
                .lineWidth(0.6)
                .rect(xCursor, y, col.width, metaHeaderH)
                .stroke()
                .rect(xCursor, y + metaHeaderH, col.width, metaValH)
                .stroke()
                .restore();

            doc
                .font('Helvetica-Bold')
                .fontSize(8)
                .fillColor('#111827')
                .text(col.label, xCursor + 3, y + 5, { width: col.width - 6, align: 'center' });

            doc
                .font('Helvetica')
                .fontSize(8.5)
                .fillColor('#111827')
                .text(col.value, xCursor + 3, y + metaHeaderH + 5, { width: col.width - 6, align: 'center' });

            xCursor += col.width;
        });

        y += metaHeaderH + metaValH + 12;

        // --- Payeur Section ---
        y = drawKeyValueSection(
            doc,
            'Personne ou organisme Payeur',
            [
                ['Type identifiant', DEFAULT_PAYER.idType],
                ['Identifiant', DEFAULT_PAYER.id],
                ['Nom et prénom ou raison sociale', DEFAULT_PAYER.name],
                ['Adresse', DEFAULT_PAYER.address],
                ['Activité/Profession', DEFAULT_PAYER.activity],
            ],
            margin,
            y,
            contentWidth
        );

        y += 12;

        // --- Bénéficiaire Section ---
        const supplierAddress =
            invoice.supplier?.address ||
            invoice.supplier?.contactInfo ||
            '—';
        y = drawKeyValueSection(
            doc,
            'Bénéficiaire',
            [
                ['Type identifiant', 'Matricule fiscal'],
                ['Identifiant', invoice.supplier?.matriculeFiscale || invoice.matriculeFiscale || '—'],
                ['Nom et prénom ou raison sociale', invoice.supplier?.name || '—'],
                ['Adresse', supplierAddress],
            ],
            margin,
            y,
            contentWidth
        );

        y += 14;

        // --- Operations / RS Breakdown Table (matching TEJ columns) ---
        const colDefs = [
            { key: 'nature', label: "Nature de l'opération", width: 171, align: 'left' },
            { key: 'ht', label: 'Montants Hors TVA', width: 56, align: 'right' },
            { key: 'vat', label: 'TVA due', width: 50, align: 'right' },
            { key: 'ttc', label: 'Montant total TVA comprise', width: 60, align: 'right' },
            { key: 'tvaRetenue', label: 'TVA retenue à la source', width: 38, align: 'right' },
            { key: 'rsRate', label: 'Taux de la retenue', width: 36, align: 'right' },
            { key: 'rsAmount', label: 'Montant de la retenue', width: 54, align: 'right' },
            { key: 'montantServi', label: 'Montant servi', width: 60.28, align: 'right' },
        ];

        const drawTableHeader = (startY) => {
            const headerH = 42;
            let cx = margin;
            colDefs.forEach((col) => {
                doc
                    .save()
                    .fillColor('#DCE3F0')
                    .rect(cx, startY, col.width, headerH)
                    .fill()
                    .strokeColor('#4B5563')
                    .lineWidth(0.6)
                    .rect(cx, startY, col.width, headerH)
                    .stroke()
                    .restore();

                doc
                    .font('Helvetica-Bold')
                    .fontSize(7.5)
                    .fillColor('#111827')
                    .text(col.label, cx + 3, startY + 6, {
                        width: col.width - 6,
                        align: 'center',
                    });

                cx += col.width;
            });
            return startY + headerH;
        };

        y = drawTableHeader(y);

        const rows = buildRSRows(invoice);
        const totals = rows.reduce(
            (acc, r) => ({
                ht: round3(acc.ht + r.ht),
                vat: round3(acc.vat + r.vat),
                ttc: round3(acc.ttc + r.ttc),
                tvaRetenue: round3(acc.tvaRetenue + r.tvaRetenue),
                rsAmount: round3(acc.rsAmount + r.rsAmount),
                montantServi: round3(acc.montantServi + r.montantServi),
            }),
            { ht: 0, vat: 0, ttc: 0, tvaRetenue: 0, rsAmount: 0, montantServi: 0 }
        );

        const cellPadX = 3.5;
        const cellPadY = 5;

        rows.forEach((row) => {
            doc.font('Helvetica').fontSize(7.5);
            const natureHeight = doc.heightOfString(row.nature, {
                width: colDefs[0].width - cellPadX * 2,
            });
            const rowH = Math.max(24, natureHeight + cellPadY * 2);

            // Page break safety (only if needed)
            if (y + rowH > pageHeight - 100) {
                doc.addPage();
                y = drawTableHeader(margin);
            }

            const values = [
                row.nature,
                formatMoney(row.ht),
                row.vat === 0 ? '0' : formatMoney(row.vat),
                formatMoney(row.ttc),
                row.tvaRetenue === 0 ? '0' : formatMoney(row.tvaRetenue),
                row.rsRate.toFixed(1),
                formatMoney(row.rsAmount),
                formatMoney(row.montantServi),
            ];

            let cx = margin;
            colDefs.forEach((col, idx) => {
                doc
                    .save()
                    .strokeColor('#4B5563')
                    .lineWidth(0.6)
                    .rect(cx, y, col.width, rowH)
                    .stroke()
                    .restore();

                doc
                    .font('Helvetica')
                    .fontSize(7.5)
                    .fillColor('#111827')
                    .text(values[idx], cx + cellPadX, y + cellPadY, {
                        width: col.width - cellPadX * 2,
                        align: col.align,
                    });

                cx += col.width;
            });

            y += rowH;
        });

        // --- Total Row ---
        const totalRowH = 22;
        if (y + totalRowH > pageHeight - 90) {
            doc.addPage();
            y = margin;
        }

        const totalValues = [
            'Total',
            formatMoney(totals.ht),
            totals.vat === 0 ? '0' : formatMoney(totals.vat),
            formatMoney(totals.ttc),
            totals.tvaRetenue === 0 ? '0' : formatMoney(totals.tvaRetenue),
            '',
            formatMoney(totals.rsAmount),
            formatMoney(totals.montantServi),
        ];

        let cx = margin;
        colDefs.forEach((col, idx) => {
            doc
                .save()
                .fillColor(idx === 0 ? '#DCE3F0' : '#F9FAFB')
                .rect(cx, y, col.width, totalRowH)
                .fill()
                .strokeColor('#4B5563')
                .lineWidth(0.7)
                .rect(cx, y, col.width, totalRowH)
                .stroke()
                .restore();

            doc
                .font('Helvetica-Bold')
                .fontSize(8)
                .fillColor('#111827')
                .text(totalValues[idx], cx + cellPadX, y + 6, {
                    width: col.width - cellPadX * 2,
                    align: idx === 0 ? 'center' : col.align,
                });

            cx += col.width;
        });

        y += totalRowH + 22;

        // --- Signature Block ---
        if (y + 55 > pageHeight - 50) {
            doc.addPage();
            y = margin;
        }

        doc
            .font('Helvetica-Bold')
            .fontSize(9)
            .fillColor('#111827')
            .text(`Fait à ${DEFAULT_PAYER.city}, le ${formatDate(new Date())}`, margin, y, {
                width: contentWidth / 2,
                align: 'left',
            })
            .text('Cachet et Signature :', margin + contentWidth / 2, y, {
                width: contentWidth / 2,
                align: 'right',
            });

        // --- Footer on every page (temporarily zero bottom margin so PDFKit never adds a blank page) ---
        const range = doc.bufferedPageRange();
        for (let i = range.start; i < range.start + range.count; i++) {
            doc.switchToPage(i);
            const savedBottom = doc.page.margins.bottom;
            doc.page.margins.bottom = 0;
            doc
                .font('Helvetica-Oblique')
                .fontSize(8)
                .fillColor('#6B7280')
                .text(
                    'Document généré automatiquement par Facture Track',
                    margin,
                    pageHeight - 26,
                    { width: contentWidth, align: 'center', lineBreak: false }
                );
            doc.page.margins.bottom = savedBottom;
        }

        doc.end();
    });
};

exports.buildRSRows = buildRSRows;
exports.RS_MIN_TTC_THRESHOLD = RS_MIN_TTC_THRESHOLD;
