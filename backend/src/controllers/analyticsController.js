import {
  getAnalyticsOverview,
  getCategoryAnalytics,
  getMonthlyTrends,
  getYearlyTrends,
} from '../services/analyticsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const overview = asyncHandler(async (req, res) => {
  const data = await getAnalyticsOverview(req.user._id, req.query);
  res.json({ success: true, data });
});

export const categories = asyncHandler(async (req, res) => {
  const data = await getCategoryAnalytics(req.user._id, req.query);
  res.json({ success: true, data });
});

export const monthly = asyncHandler(async (req, res) => {
  const data = await getMonthlyTrends(req.user._id, req.query);
  res.json({ success: true, data });
});

export const yearly = asyncHandler(async (req, res) => {
  const data = await getYearlyTrends(req.user._id);
  res.json({ success: true, data });
});
