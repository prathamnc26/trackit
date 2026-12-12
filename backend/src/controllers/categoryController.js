import Decimal from 'decimal.js';
import { Category } from '../models/Category.js';
import { Transaction } from '../models/Transaction.js';
import { Budget } from '../models/Budget.js';
import { UserPreferences } from '../models/UserPreferences.js';
import {
  getExchangeRates,
  resolveTransactionReportingAmount,
} from '../services/currencyService.js';
import { getCurrencyMeta } from '../config/currencies.js';
import { decimalToString, roundForCurrency } from '../utils/money.js';
import { getMonthDateRange, getMonthKey } from '../utils/dateUtils.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listCategories = asyncHandler(async (req, res) => {
  const { type, includeArchived } = req.query;
  const filter = { userId: req.user._id };
  if (type === 'income' || type === 'expense') filter.type = type;
  if (includeArchived !== 'true') filter.isArchived = false;

  const prefs = (await UserPreferences.findOne({ userId: req.user._id })) || {
    baseCurrency: 'USD',
  };
  const baseCurrency = prefs.baseCurrency || 'USD';
  const { decimals } = getCurrencyMeta(baseCurrency);
  const { start, end } = getMonthDateRange(getMonthKey());

  const [categories, allTxCounts, monthTx, rateBundle] = await Promise.all([
    Category.find(filter).sort({ isDefault: -1, name: 1 }),
    Transaction.aggregate([
      { $match: { userId: req.user._id } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]),
    Transaction.find({ userId: req.user._id, date: { $gte: start, $lte: end } }),
    getExchangeRates(baseCurrency),
  ]);

  const countMap = new Map(allTxCounts.map((c) => [c._id.toString(), c.count]));
  const monthAmountMap = new Map();

  for (const tx of monthTx) {
    const cid = tx.categoryId.toString();
    const { reportingAmount } = resolveTransactionReportingAmount(
      tx,
      baseCurrency,
      rateBundle.rates
    );
    monthAmountMap.set(cid, (monthAmountMap.get(cid) || new Decimal(0)).plus(reportingAmount));
  }

  const enriched = categories.map((cat) => {
    const id = cat._id.toString();
    const monthlyTotal = roundForCurrency(monthAmountMap.get(id) || new Decimal(0), baseCurrency);
    return {
      ...cat.toJSON(),
      transactionCount: countMap.get(id) || 0,
      monthlyTotal: decimalToString(monthlyTotal, decimals),
      baseCurrency,
    };
  });

  res.json({
    success: true,
    data: enriched,
  });
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, type, icon, color } = req.body;

  const existing = await Category.findOne({
    userId: req.user._id,
    type,
    name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
  });

  if (existing) {
    throw new AppError(
      `A ${type} category named "${existing.name}" already exists`,
      409,
      'CATEGORY_EXISTS'
    );
  }

  const category = await Category.create({
    userId: req.user._id,
    name,
    type,
    icon,
    color,
    isDefault: false,
  });

  res.status(201).json({
    success: true,
    data: category.toJSON(),
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  if (req.body.name && req.body.name.toLowerCase() !== category.name.toLowerCase()) {
    const duplicate = await Category.findOne({
      userId: req.user._id,
      type: category.type,
      _id: { $ne: category._id },
      name: {
        $regex: new RegExp(`^${req.body.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      },
    });
    if (duplicate) {
      throw new AppError(
        `A ${category.type} category named "${duplicate.name}" already exists`,
        409,
        'CATEGORY_EXISTS'
      );
    }
    category.name = req.body.name;
  }

  if (req.body.icon !== undefined) category.icon = req.body.icon;
  if (req.body.color !== undefined) category.color = req.body.color;
  if (req.body.isArchived !== undefined) category.isArchived = req.body.isArchived;

  await category.save();

  res.json({
    success: true,
    data: category.toJSON(),
  });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  if (category.isDefault) {
    throw new AppError(
      'Default categories cannot be deleted. You can rename or archive them instead.',
      400,
      'CANNOT_DELETE_DEFAULT'
    );
  }

  const [txCount, budgetCount] = await Promise.all([
    Transaction.countDocuments({ userId: req.user._id, categoryId: category._id }),
    Budget.countDocuments({ userId: req.user._id, categoryId: category._id }),
  ]);

  const { reassignTo, archive } = req.query;

  if (txCount > 0 || budgetCount > 0) {
    if (archive === 'true') {
      category.isArchived = true;
      await category.save();
      return res.json({
        success: true,
        archived: true,
        message: 'Category archived because it has existing transactions or budgets.',
        data: category.toJSON(),
      });
    }

    if (reassignTo) {
      if (reassignTo === category._id.toString()) {
        throw new AppError('Cannot reassign to the same category', 400, 'INVALID_REASSIGNMENT');
      }
      const target = await Category.findOne({
        _id: reassignTo,
        userId: req.user._id,
        isArchived: false,
      });
      if (!target) {
        throw new AppError('Reassignment target category not found', 404, 'CATEGORY_NOT_FOUND');
      }
      if (target.type !== category.type) {
        throw new AppError(
          'Reassignment target category must have the same type',
          400,
          'CATEGORY_TYPE_MISMATCH'
        );
      }

      await Transaction.updateMany(
        { userId: req.user._id, categoryId: category._id },
        { $set: { categoryId: target._id } }
      );
      await Budget.deleteMany({ userId: req.user._id, categoryId: category._id });
      await Category.deleteOne({ _id: category._id });

      return res.json({
        success: true,
        reassignedTo: target._id,
        message: `Reassigned ${txCount} transaction(s) to "${target.name}" and deleted category.`,
      });
    }

    throw new AppError(
      `Category is used by ${txCount} transaction(s) and ${budgetCount} budget(s). Provide a replacement category (reassignTo) or archive=true.`,
      409,
      'CATEGORY_IN_USE',
      { transactionCount: txCount, budgetCount }
    );
  }

  await Category.deleteOne({ _id: category._id });

  res.json({
    success: true,
    message: 'Category deleted successfully',
  });
});
