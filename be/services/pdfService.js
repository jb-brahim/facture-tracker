const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

/**
 * Generates an RS (Retenue à la Source) Certificate PDF
 * @param {Object} invoice Invoice object with populated supplier and site
 * @returns {Promise<Buffer>} PDF Buffer
 */
exports.generateRSCertificate = async (invoice) => {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        let buffers = [];
        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => resolve(Buffer.concat(buffers)));

        // --- Header Section ---
        doc.fontSize(20).text('CERTIFICAT DE RETENUE À LA SOURCE', { align: 'center', underline: true });
        doc.moveDown(2);

        // --- Company / Payer Info (Hardcoded for Demo or from ENV) ---
        doc.fontSize(12).font('Helvetica-Bold').text('PAYEUR (ENTREPRISE):');
        doc.font('Helvetica').text('S.O.S.A.B System');
        doc.text('Avenue de l\'environnement, Tunis');
        doc.text('Matricule Fiscale: 1234567/A/M/000');
        doc.moveDown();

        // --- Supplier Info ---
        doc.font('Helvetica-Bold').text('BÉNÉFICIAIRE (FOURNISSEUR):');
        doc.font('Helvetica').text(`Nom: ${invoice.supplier?.name}`);
        doc.text(`Matricule Fiscale: ${invoice.supplier?.matriculeFiscale || 'N/A'}`);
        doc.text(`Adresse: ${invoice.supplier?.email || 'N/A'}`); // Using email as placeholder for address
        doc.moveDown();

        // --- Invoice / RS Details ---
        doc.font('Helvetica-Bold').text('DÉTAILS DE L\'OPÉRATION:');
        doc.moveDown(0.5);

        const tableTop = doc.y;
        doc.font('Helvetica-Bold');
        doc.text('Référence', 50, tableTop);
        doc.text('Date', 150, tableTop);
        doc.text('HT (TND)', 250, tableTop);
        doc.text('% RS', 350, tableTop);
        doc.text('Montant RS', 450, tableTop);

        doc.moveTo(50, doc.y + 5).lineTo(550, doc.y + 5).stroke();
        doc.moveDown(1);

        doc.font('Helvetica');
        const rowY = doc.y;
        doc.text(invoice.supplierReference, 50, rowY);
        doc.text(new Date(invoice.invoiceDate).toLocaleDateString(), 150, rowY);
        doc.text(invoice.preTaxAmount.toFixed(3), 250, rowY);
        doc.text(`${invoice.rsRate}%`, 350, rowY);
        doc.text(invoice.rsAmount.toFixed(3), 450, rowY);

        doc.moveDown(4);

        // --- Summary & Signature ---
        doc.font('Helvetica-Bold').text(`TOTAL RETENU: ${invoice.rsAmount.toFixed(3)} TND`, { align: 'right' });
        doc.moveDown(3);

        const dateStr = new Date().toLocaleDateString();
        doc.text(`Fait à Tunis, le ${dateStr}`, { align: 'left' });
        doc.moveDown(2);

        doc.text('Cachet et Signature:', { align: 'right' });

        // --- Footer ---
        doc.fontSize(10).font('Helvetica-Oblique').text('Document généré automatiquement par Facture Track', 50, doc.page.height - 50, { align: 'center' });

        doc.end();
    });
};
