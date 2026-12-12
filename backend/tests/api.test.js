import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { Transaction } from '../src/models/Transaction.js';

let app;

before(async () => {
  process.env.NODE_ENV = 'test';
  await connectDB();
  app = createApp();
});

after(async () => {
  await disconnectDB();
});

function extractCsrfCookie(cookies = []) {
  const csrfCookie = cookies.find((c) => c.startsWith('csrfToken='));
  if (!csrfCookie) return '';
  return csrfCookie.split(';')[0].split('=')[1];
}

describe('TrackIt Full-Stack API Integration Tests', () => {
  const agentA = request.agent(null);
  let csrfA = '';
  let userAToken = '';
  let expenseCategoriesA = [];
  let createdTxId = '';
  let customCatId = '';
  let budgetId = '';

  const agentB = request.agent(null);
  let csrfB = '';

  it('registers User A, seeds default categories & preferences, and sets auth cookies', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Finance',
        email: 'alice@example.com',
        password: 'Password123',
        baseCurrency: 'USD',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'alice@example.com');
    assert.equal(res.body.data.preferences.baseCurrency, 'USD');
    assert.ok(res.body.data.accessToken);
    userAToken = res.body.data.accessToken;

    const cookies = res.headers['set-cookie'] || [];
    csrfA = extractCsrfCookie(cookies);
    assert.ok(csrfA.length > 10);

    // Check seeded categories via Bearer auth
    const catRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(catRes.status, 200);
    const cats = catRes.body.data;
    const exp = cats.filter((c) => c.type === 'expense');
    const inc = cats.filter((c) => c.type === 'income');
    assert.equal(exp.length, 11);
    assert.equal(inc.length, 6);
    expenseCategoriesA = exp;
  });

  it('rejects duplicate registration and invalid login', async () => {
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Alice Clone',
      email: 'alice@example.com',
      password: 'Password123',
    });
    assert.equal(dup.status, 409);

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword1',
    });
    assert.equal(badLogin.status, 401);
  });

  it('enforces CSRF protection on cookie-authenticated mutations', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123',
    });
    assert.equal(loginRes.status, 200);
    const cookies = loginRes.headers['set-cookie'];
    csrfA = extractCsrfCookie(cookies);

    const foodCat = expenseCategoriesA.find((c) => c.name === 'Food & Dining');

    // Missing CSRF header with cookie auth should fail 403
    const noCsrf = await request(app)
      .post('/api/transactions')
      .set('Cookie', cookies)
      .send({
        title: 'Coffee',
        amount: '5.50',
        type: 'expense',
        categoryId: foodCat._id,
        currency: 'USD',
        date: new Date().toISOString(),
        paymentMethod: 'Card',
      });
    assert.equal(noCsrf.status, 403);

    // With valid CSRF header should succeed 201
    const withCsrf = await request(app)
      .post('/api/transactions')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfA)
      .send({
        title: 'Team Lunch',
        amount: '45.25',
        type: 'expense',
        categoryId: foodCat._id,
        currency: 'USD',
        date: new Date().toISOString(),
        paymentMethod: 'Card',
        tags: ['lunch', 'work'],
      });
    assert.equal(withCsrf.status, 201);
    assert.equal(withCsrf.body.data.originalAmount, '45.25');
    assert.equal(withCsrf.body.data.convertedAmount, '45.25');
    createdTxId = withCsrf.body.data._id;
  });

  it('supports multi-currency transactions and preserves historical snapshot when base currency changes', async () => {
    const travelCat = expenseCategoriesA.find((c) => c.name === 'Travel');
    const txRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        title: 'Tokyo Hotel',
        amount: '15320',
        type: 'expense',
        categoryId: travelCat._id,
        currency: 'JPY',
        date: new Date().toISOString(),
        paymentMethod: 'Card',
        manualExchangeRate: '0.0065',
      });

    assert.equal(txRes.status, 201);
    assert.equal(txRes.body.data.originalAmount, '15320');
    assert.equal(txRes.body.data.originalCurrency, 'JPY');
    assert.equal(txRes.body.data.baseCurrencyAtEntry, 'USD');
    assert.equal(txRes.body.data.convertedAmount, '99.58');
    assert.equal(txRes.body.data.rateSource, 'manual');

    const jpyTxId = txRes.body.data._id;

    // Change user's base currency to INR
    const settingsRes = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ baseCurrency: 'INR' });
    assert.equal(settingsRes.status, 200);
    assert.equal(settingsRes.body.data.baseCurrency, 'INR');
    assert.equal(settingsRes.body.currencyChanged, true);

    // Verify stored DB record was NOT overwritten
    const dbTx = await Transaction.findById(jpyTxId);
    assert.equal(dbTx.originalAmount.toString(), '15320');
    assert.equal(dbTx.originalCurrency, 'JPY');
    assert.equal(dbTx.baseCurrencyAtEntry, 'USD');
    assert.equal(dbTx.convertedAmount.toString(), '99.58');

    // Verify API reports in new baseCurrency INR dynamically
    const fetched = await request(app)
      .get(`/api/transactions/${jpyTxId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data.reportingCurrency, 'INR');
    assert.equal(fetched.body.data.isHistoricalSnapshot, false);

    // Switch back to USD for remaining tests
    await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ baseCurrency: 'USD' });
  });

  it('prevents deleting categories in use and supports reassignment', async () => {
    const createCat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Subscriptions',
        type: 'expense',
        icon: 'repeat',
        color: '#6366f1',
      });
    assert.equal(createCat.status, 201);
    customCatId = createCat.body.data._id;

    // Create tx in custom category
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        title: 'Cloud Storage',
        amount: '10.00',
        type: 'expense',
        categoryId: customCatId,
        currency: 'USD',
        date: new Date().toISOString(),
        paymentMethod: 'Card',
      });

    // Attempt delete without reassignTo or archive -> 409
    const blocked = await request(app)
      .delete(`/api/categories/${customCatId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(blocked.status, 409);

    // Reassign to Other and delete
    const otherCat = expenseCategoriesA.find((c) => c.name === 'Other');
    const reassigned = await request(app)
      .delete(`/api/categories/${customCatId}?reassignTo=${otherCat._id}`)
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(reassigned.status, 200);
  });

  it('calculates budgets, warning thresholds (75%/90%/exceeded), and analytics', async () => {
    const now = new Date();
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

    const createBudget = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        categoryId: null,
        month,
        amount: '180.00',
      });
    assert.equal(createBudget.status, 201);
    budgetId = createBudget.body.data._id;

    // Total expenses so far: 45.25 + 99.58 + 10.00 = 154.83 -> 86.02% (>=75% warning)
    const budgetsRes = await request(app)
      .get(`/api/budgets?month=${month}`)
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(budgetsRes.status, 200);
    assert.equal(budgetsRes.body.data.budgets[0].spent, '154.83');
    assert.equal(budgetsRes.body.data.budgets[0].status, 'warning');

    const overviewRes = await request(app)
      .get('/api/analytics/overview?period=monthly')
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(overviewRes.status, 200);
    assert.equal(overviewRes.body.data.summary.totalExpenses, '154.83');

    // Update budget limit to 165 -> 154.83 / 165 = 93.84% (critical >= 90%)
    await request(app)
      .put(`/api/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ amount: '165.00' });

    const criticalRes = await request(app)
      .get(`/api/budgets?month=${month}`)
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(criticalRes.body.data.budgets[0].status, 'critical');

    // Update budget limit to 100 -> 154.83 / 100 = 154.83% (exceeded > 100%)
    await request(app)
      .put(`/api/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ amount: '100.00' });

    const exceededRes = await request(app)
      .get(`/api/budgets?month=${month}`)
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(exceededRes.body.data.budgets[0].status, 'exceeded');

    // Monthly & yearly analytics endpoints
    const monthlyRes = await request(app)
      .get('/api/analytics/monthly?months=6')
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(monthlyRes.status, 200);
    assert.equal(monthlyRes.body.data.series.length, 6);

    const yearlyRes = await request(app)
      .get('/api/analytics/yearly')
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(yearlyRes.status, 200);
    assert.ok(yearlyRes.body.data.series.length >= 1);
  });

  it('isolates data between users and exports CSV, Excel CSV, and PDF', async () => {
    const regB = await request(app).post('/api/auth/register').send({
      name: 'Bob Isolated',
      email: 'bob@example.com',
      password: 'Password123',
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.body.data.accessToken;

    // Bob cannot view or delete Alice's transaction or budget
    const forbiddenTx = await request(app)
      .get(`/api/transactions/${createdTxId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(forbiddenTx.status, 404);

    const forbiddenBudget = await request(app)
      .delete(`/api/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(forbiddenBudget.status, 404);

    // Exports for Alice
    const csvRes = await request(app)
      .get('/api/exports/csv')
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.text, /Team Lunch/);

    const excelRes = await request(app)
      .get('/api/exports/excel-csv')
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(excelRes.status, 200);
    assert.ok(excelRes.text.startsWith('\uFEFF'));

    const pdfRes = await request(app)
      .get('/api/exports/pdf')
      .set('Authorization', `Bearer ${userAToken}`);
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers['content-type'], 'application/pdf');
    assert.ok(pdfRes.body.subarray(0, 4).toString() === '%PDF');
  });

  it('supports forgot-password and reset-password flow', async () => {
    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'alice@example.com' });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.devPreview?.token);

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: forgot.body.devPreview.token,
        password: 'NewPassword456',
      });
    assert.equal(reset.status, 200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'NewPassword456' });
    assert.equal(loginNew.status, 200);
    const loginCookies = loginNew.headers['set-cookie'];
    const csrfNew = extractCsrfCookie(loginCookies);

    // Refresh token rotation
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', loginCookies);
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.data.accessToken);
    const rotatedCookies = refreshRes.headers['set-cookie'];
    const rotatedCsrf = extractCsrfCookie(rotatedCookies);

    // Reuse of old refresh token should fail 401
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', loginCookies);
    assert.equal(reuseRes.status, 401);

    // Log back in to test profile, transaction edit/delete, analytics/categories, currencies, and account deletion
    const reLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'NewPassword456' });
    assert.equal(reLogin.status, 200);
    const freshCookies = reLogin.headers['set-cookie'];
    const freshCsrf = extractCsrfCookie(freshCookies);

    // Update transaction notes without mutating historical rate
    const editTxRes = await request(app)
      .put(`/api/transactions/${createdTxId}`)
      .set('Cookie', freshCookies)
      .set('X-CSRF-Token', freshCsrf)
      .send({ notes: 'Updated lunch note' });
    assert.equal(editTxRes.status, 200);
    assert.equal(editTxRes.body.data.notes, 'Updated lunch note');
    assert.equal(editTxRes.body.data.convertedAmount, '45.25');

    // Category analytics & currency rates endpoints
    const catAnalytics = await request(app)
      .get('/api/analytics/categories?period=monthly')
      .set('Cookie', freshCookies);
    assert.equal(catAnalytics.status, 200);
    assert.ok(catAnalytics.body.data.breakdown.length >= 1);

    const currenciesRes = await request(app).get('/api/currencies');
    assert.equal(currenciesRes.status, 200);
    assert.equal(currenciesRes.body.data.length, 9);

    const ratesRes = await request(app)
      .get('/api/currencies/rates?base=INR')
      .set('Cookie', freshCookies);
    assert.equal(ratesRes.status, 200);
    assert.equal(ratesRes.body.data.baseCurrency, 'INR');

    // Delete transaction
    const delTxRes = await request(app)
      .delete(`/api/transactions/${createdTxId}`)
      .set('Cookie', freshCookies)
      .set('X-CSRF-Token', freshCsrf);
    assert.equal(delTxRes.status, 200);

    // Update profile
    const profRes = await request(app)
      .put('/api/auth/profile')
      .set('Cookie', freshCookies)
      .set('X-CSRF-Token', freshCsrf)
      .send({ name: 'Alice Updated', email: 'alice@example.com' });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.data.user.name, 'Alice Updated');

    // Delete account
    const delAcctRes = await request(app)
      .delete('/api/auth/account')
      .set('Cookie', freshCookies)
      .set('X-CSRF-Token', freshCsrf)
      .send({ password: 'NewPassword456' });
    assert.equal(delAcctRes.status, 200);

    // Verify account no longer accessible
    const meAfterDelete = await request(app)
      .get('/api/auth/me')
      .set('Cookie', freshCookies);
    assert.equal(meAfterDelete.status, 401);
    assert.ok(csrfNew && rotatedCsrf);
  });
});
