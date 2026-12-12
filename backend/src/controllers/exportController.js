import { Transaction } from '../models/Transaction.js';
import { UserPreferences } from '../models/UserPreferences.js';
import { getExchangeRates } from '../services/currencyService.js';
import { generateCsvExport, generatePdfExport } from '../services/exportService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function getFilteredTransactions(userId, query) {
  const filter = { userId };
  if (query.type === 'income' || query.type === 'expense') filter.type = query.type;
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.currency) filter.originalCurrency = query.currency;

  if (query.startDate || query.endDate) {
    filter.date = {};
    if (query.startDate) filter.date.$gte = new Date(`${query.startDate.slice(0, 10)}T00:00:00.000Z`);
    if (query.endDate) filter.date.$lte = new Date(`${query.endDate.slice(0, 10)}T23:59:59.999Z`);
  }

  const [transactions, prefs] = await Promise.all([
    Transaction.find(filter)
      .populate('categoryId', 'name icon color type')
      .sort({ date: -1 }),
    UserPreferences.findOne({ userId }),
  ]);

  const baseCurrency = prefs?.baseCurrency || 'USD';
  const rateBundle = await getExchangeRates(baseCurrency);

  return {
    transactions,
    baseCurrency,
    rates: rateBundle.rates,
  };
}

export const exportCsv = asyncHandler(async (req, res) => {
  const { transactions, baseCurrency, rates } = await getFilteredTransactions(
    req.user._id,
    req.query
  );
  const csv = generateCsvExport(transactions, baseCurrency, rates, { excelCompatible: false });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="trackit-transactions.csv"');
  res.send(csv);
});

export const exportExcelCsv = asyncHandler(async (req, res) => {
  const { transactions, baseCurrency, rates } = await getFilteredTransactions(
    req.user._id,
    req.query
  );
  const csv = generateCsvExport(transactions, baseCurrency, rates, { excelCompatible: true });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="trackit-transactions-excel.csv"');
  res.send(csv);
});

export const exportPdf = asyncHandler(async (req, res) => {
  const { transactions, baseCurrency, rates } = await getFilteredTransactions(
    req.user._id,
    req.query
  );
  const pdfBuffer = await generatePdfExport({
    transactions,
    user: req.user,
    baseCurrency,
    rates,
    filters: req.query,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="trackit-financial-summary.pdf"');
  res.send(pdfBuffer);
});
