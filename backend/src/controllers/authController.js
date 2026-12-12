import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { UserPreferences } from '../models/UserPreferences.js';
import { Category } from '../models/Category.js';
import { Transaction } from '../models/Transaction.js';
import { Budget } from '../models/Budget.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { seedUserDefaults } from '../services/seedService.js';
import { sendPasswordResetEmail } from '../services/emailService.js';
import {
  clearSessionCookies,
  hashToken,
  issueSessionTokens,
  verifyRefreshToken,
} from '../services/tokenService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const BCRYPT_ROUNDS = 12;

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, baseCurrency } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name,
    email,
    passwordHash,
    lastLoginAt: new Date(),
  });

  await seedUserDefaults(user._id, baseCurrency);
  const preferences = await UserPreferences.findOne({ userId: user._id });

  const { accessToken } = await issueSessionTokens(res, user, req.headers['user-agent']);

  res.status(201).json({
    success: true,
    data: {
      user: user.toJSON(),
      preferences: preferences.toJSON(),
      accessToken,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  await seedUserDefaults(user._id);
  const preferences = await UserPreferences.findOne({ userId: user._id });

  const { accessToken } = await issueSessionTokens(res, user, req.headers['user-agent']);

  res.json({
    success: true,
    data: {
      user: user.toJSON(),
      preferences: preferences.toJSON(),
      accessToken,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefresh = req.cookies?.refreshToken;
  if (rawRefresh) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(rawRefresh), revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }
  clearSessionCookies(res);
  res.json({ success: true, message: 'Logged out successfully' });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawRefresh = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!rawRefresh) {
    clearSessionCookies(res);
    throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
  }

  let payload;
  try {
    payload = verifyRefreshToken(rawRefresh);
  } catch {
    clearSessionCookies(res);
    throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_INVALID');
  }

  const tokenHash = hashToken(rawRefresh);
  const storedToken = await RefreshToken.findOne({ tokenHash });

  if (!storedToken || storedToken.revokedAt || storedToken.expiresAt < new Date()) {
    // Possible token reuse: revoke all active sessions for this user
    if (payload?.sub) {
      await RefreshToken.updateMany(
        { userId: payload.sub, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    clearSessionCookies(res);
    throw new AppError('Session has expired. Please log in again.', 401, 'REFRESH_REVOKED');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    clearSessionCookies(res);
    throw new AppError('User not found', 401, 'UNAUTHORIZED');
  }

  storedToken.revokedAt = new Date();
  await storedToken.save();

  const { accessToken } = await issueSessionTokens(res, user, req.headers['user-agent']);

  res.json({
    success: true,
    data: { accessToken },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  let devPreview = null;
  if (user) {
    const rawResetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = hashToken(rawResetToken);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const resetUrl = `${env.clientUrl}/reset-password?token=${rawResetToken}`;
    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
    });

    if (!env.isProd && emailResult.fallbackLogged) {
      devPreview = {
        message: 'SMTP is not configured; using development reset link preview.',
        resetUrl,
        token: rawResetToken,
      };
    }
  }

  res.json({
    success: true,
    message: 'If an account exists for that email, password reset instructions have been sent.',
    ...(devPreview ? { devPreview } : {}),
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const tokenHash = hashToken(token);

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt +passwordHash');

  if (!user) {
    throw new AppError('Password reset link is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  clearSessionCookies(res);

  res.json({
    success: true,
    message: 'Password has been reset successfully. Please log in with your new password.',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  await seedUserDefaults(req.user._id);
  const preferences = await UserPreferences.findOne({ userId: req.user._id });

  res.json({
    success: true,
    data: {
      user: req.user.toJSON(),
      preferences: preferences.toJSON(),
    },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;

  if (email !== req.user.email) {
    const emailTaken = await User.findOne({ email, _id: { $ne: req.user._id } });
    if (emailTaken) {
      throw new AppError('Email is already in use by another account', 409, 'EMAIL_EXISTS');
    }
  }

  req.user.name = name;
  req.user.email = email;
  await req.user.save();

  res.json({
    success: true,
    data: { user: req.user.toJSON() },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  await issueSessionTokens(res, user, req.headers['user-agent']);

  res.json({
    success: true,
    message: 'Password updated successfully',
  });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  const { password } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError('Password confirmation failed', 400, 'INVALID_PASSWORD');
  }

  await Promise.all([
    Transaction.deleteMany({ userId: user._id }),
    Budget.deleteMany({ userId: user._id }),
    Category.deleteMany({ userId: user._id }),
    UserPreferences.deleteMany({ userId: user._id }),
    RefreshToken.deleteMany({ userId: user._id }),
    User.deleteOne({ _id: user._id }),
  ]);

  clearSessionCookies(res);

  res.json({
    success: true,
    message: 'Your account and all associated financial data have been permanently deleted.',
  });
});
