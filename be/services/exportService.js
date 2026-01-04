const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const Invoice = require('../models/Invoice');

/**
 * Generate PDF of invoices
 * @param {Object} res 
 * @param {Array} invoices 
 */
const generateInvoiceExcel = async (res, invoices) => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Invoices');

    worksheet.columns = [
        { header: 'Supplier', key: 'supplier', width: 30 },
        { header: 'Reference', key: 'reference', width: 20 },
        { header: 'Fiscal ID', key: 'matricule', width: 20 },
        { header: 'Amount', key: 'amount', width: 15 },
        { header: 'Date', key: 'date', width: 15 },
    ];

    invoices.forEach(inv => {
        worksheet.addRow({
            supplier: inv.supplier ? inv.supplier.name : 'Unknown',
            reference: inv.supplierReference,
            matricule: inv.matriculeFiscale,
            amount: inv.amount,
            date: new Date(inv.invoiceDate).toLocaleDateString()
        });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=invoices.xlsx');

    await workbook.xlsx.write(res);
    res.end();
};

module.exports = {
    generateInvoiceExcel
};
