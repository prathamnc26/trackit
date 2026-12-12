import PDFDocument from 'pdfkit';
import Decimal from 'decimal.js';
import { getCurrencyMeta } from '../config/currencies.js';
import { decimalToString, roundForCurrency, subMoney, toDecimal } from '../utils/money.js';
import { resolveTransactionReportingAmount } from './currencyService.js';

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateCsvExport(transactions, baseCurrency, rates, { excelCompatible = false } = {}) {
  const { decimals } = getCurrencyMeta(baseCurrency);
  const headers = [
    'Date',
    'Title',
    'Type',
    'Category',
    'Original Amount',
    'Original Currency',
    'Exchange Rate',
    'Converted Amount (Snapshot)',
    'Snapshot Currency',
    `Reporting Amount (${baseCurrency})`,
    'Payment Method',
    'Tags',
    'Notes',
  ];

  const rows = transactions.map((tx) => {
    const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
    return [
      new Date(tx.date).toISOString().slice(0, 10),
      tx.title,
      tx.type,
      tx.categoryId?.name || 'Other',
      tx.originalAmount?.toString() || '0',
      tx.originalCurrency,
      tx.exchangeRate?.toString() || '1',
      tx.convertedAmount?.toString() || '0',
      tx.baseCurrencyAtEntry,
      decimalToString(reportingAmount, decimals),
      tx.paymentMethod,
      (tx.tags || []).join('; '),
      tx.notes || '',
    ].map(escapeCsvCell);
  });

  const csvBody = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  return excelCompatible ? `\uFEFF${csvBody}` : csvBody;
}

export function generatePdfExport({ transactions, user, baseCurrency, rates, filters }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { decimals, symbol } = getCurrencyMeta(baseCurrency);

    let totalIncome = new Decimal(0);
    let totalExpense = new Decimal(0);
    for (const tx of transactions) {
      const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
      if (tx.type === 'income') totalIncome = totalIncome.plus(reportingAmount);
      else totalExpense = totalExpense.plus(reportingAmount);
    }
    const netSavings = roundForCurrency(subMoney(totalIncome, totalExpense), baseCurrency);

    // Header
    doc.fontSize(20).fillColor('#0f172a').text('TrackIt Financial Summary', { align: 'left' });
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(`Account: ${user.name} (${user.email})`)
      .text(`Base Currency: ${baseCurrency}   |   Generated: ${new Date().toISOString().slice(0, 10)}`)
      .text(
        `Filters: ${filters.startDate || 'All start'} to ${filters.endDate || 'Present'} | Type: ${
          filters.type || 'All'
        } | Currency: ${filters.currency || 'All'}`
      );

    doc.moveDown(1);

    // Summary Box
    const boxY = doc.y;
    doc.rect(48, boxY, 499, 64).fillAndStroke('#f8fafc', '#e2e8f0');
    doc.fillColor('#0f172a').fontSize(10);
    doc.text('Total Income', 64, boxY + 14);
    doc.text('Total Expenses', 230, boxY + 14);
    doc.text('Net Savings', 400, boxY + 14);

    doc.fontSize(13).fillColor('#059669').text(
      `${symbol}${decimalToString(roundForCurrency(totalIncome, baseCurrency), decimals)}`,
      64,
      boxY + 32
    );
    doc.fillColor('#dc2626').text(
      `${symbol}${decimalToString(roundForCurrency(totalExpense, baseCurrency), decimals)}`,
      230,
      boxY + 32
    );
    doc.fillColor('#0f172a').text(
      `${symbol}${decimalToString(netSavings, decimals)}`,
      400,
      boxY + 32
    );

    doc.y = boxY + 84;
    doc.fontSize(12).fillColor('#0f172a').text(`Transactions (${transactions.length})`, 48);
    doc.moveDown(0.5);

    // Table header
    const drawTableHeader = () => {
      const y = doc.y;
      doc.fontSize(9).fillColor('#64748b');
      doc.text('Date', 48, y, { width: 65 });
      doc.text('Title', 118, y, { width: 145 });
      doc.text('Category', 268, y, { width: 95 });
      doc.text('Original', 368, y, { width: 85, align: 'right' });
      doc.text(`Base (${baseCurrency})`, 458, y, { width: 89, align: 'right' });
      doc.moveTo(48, y + 14).lineTo(547, y + 14).strokeColor('#cbd5e1').stroke();
      doc.y = y + 20;
    };

    drawTableHeader();

    for (const tx of transactions) {
      if (doc.y > 745) {
        doc.addPage();
        drawTableHeader();
      }
      const y = doc.y;
      const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
      const origMeta = getCurrencyMeta(tx.originalCurrency);
      const sign = tx.type === 'income' ? '+' : '-';

      doc.fontSize(9).fillColor('#334155');
      doc.text(new Date(tx.date).toISOString().slice(0, 10), 48, y, { width: 65 });
      doc.text(tx.title.slice(0, 28), 118, y, { width: 145 });
      doc.text((tx.categoryId?.name || 'Other').slice(0, 18), 268, y, { width: 95 });
      doc.text(
        `${origMeta.symbol}${toDecimal(tx.originalAmount).toFixed(origMeta.decimals)} ${tx.originalCurrency}`,
        368,
        y,
        { width: 85, align: 'right' }
      );
      doc
        .fillColor(tx.type === 'income' ? '#059669' : '#0f172a')
        .text(`${sign}${symbol}${decimalToString(reportingAmount, decimals)}`, 458, y, {
          width: 89,
          align: 'right',
        });

      doc.y = y + 18;
    }

    doc.end();
  });
}
