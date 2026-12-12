# TrackIt — Personal Expense Tracker & Multi-Currency Finance App

TrackIt is a production-quality, mobile-first full-stack personal finance management web application built with **React, TypeScript, Vite, Tailwind CSS, Recharts, Node.js, Express, and MongoDB (Mongoose)**.

---

## Core Capabilities

- **Secure Cookie-Based JWT Authentication**: Access + refresh token rotation in `httpOnly` cookies, double-submit CSRF protection (`X-CSRF-Token`), `bcrypt` password hashing, rate limiting, `helmet`, strict CORS, NoSQL input sanitization, forgot/reset password flow, and complete user data isolation.
- **Multi-Currency Engine & Decimal-Safe Money Math**: Supports `INR`, `USD`, `EUR`, `GBP`, `AED`, `JPY`, `SGD`, `AUD`, and `CAD` using `decimal.js` and MongoDB `Decimal128` (zero IEEE-754 floating-point drift). Every transaction preserves an immutable historical snapshot (`originalAmount`, `originalCurrency`, `exchangeRate`, `convertedAmount`, `baseCurrencyAtEntry`, `rateDate`, `rateSource`). Live rates come from `open.er-api.com` with `frankfurter.app` + MongoDB cache + baseline fallbacks.
- **Dynamic Financial Dashboard**: Real-time totals for available balance, income, expenses, savings rate, monthly spending, spending by category, income vs expenses, monthly trends, and budget utilization with Weekly / Monthly / Yearly / Custom range filters.
- **Transaction Management**: Fast mobile & desktop entry, search, multi-filter (category, type, date range, payment method, currency), sorting, pagination, audit detail view, and confirmation before deletion.
- **Category Management**: 11 default expense categories and 6 default income categories seeded per user, custom category creation with icon & color pickers, and safe deletion requiring transaction reassignment or archival.
- **Budgeting & Alerts**: Monthly overall and per-category budgets with configurable `75%` warning, `90%` critical, and `>100%` exceeded visual alerts.
- **Financial Analytics**: 12-month cash flow, savings trends, category breakdown, average daily expenditure, and year-over-year comparisons.
- **Settings & Data Exports**: Light / Dark / System themes, locale-aware date & number formatting, notification preferences, password & account management, and filtered exports to **CSV**, **Excel-compatible CSV (UTF-8 BOM)**, and **PDF Financial Summary**.

---

## Project Structure

```text
trackit/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── config/          # Env, DB (MongoDB + in-memory test mode), Currencies
│   │   ├── controllers/     # Auth, Transactions, Categories, Budgets, Analytics, Settings, Currencies, Exports
│   │   ├── middleware/      # JWT Auth, CSRF, Input Sanitizer, Rate Limiter, Zod Validate, Error Handler
│   │   ├── models/          # User, UserPreferences, Category, Transaction, Budget, ExchangeRateCache, RefreshToken
│   │   ├── routes/          # Express REST routers
│   │   ├── services/        # Currency rates, Analytics calculations, PDF/CSV exports, Email, Seed, Token rotation
│   │   ├── utils/           # Decimal128/Decimal.js math, Date helpers, AppError, asyncHandler
│   │   ├── validators/      # Zod request schemas
│   │   ├── app.js
│   │   └── server.js
│   └── tests/               # Node test runner + Supertest integration suite
└── frontend/
    ├── .env.example
    ├── package.json
    └── src/
        ├── components/      # UI primitives & TransactionModal
        ├── context/         # AuthContext, ThemeContext, ToastContext
        ├── layouts/         # Responsive desktop sidebar + mobile bottom navigation shell
        ├── pages/           # Auth, Dashboard, Transactions, Categories, Budgets, Analytics, Settings
        ├── services/        # Typed Axios client + domain service modules
        ├── types/           # TypeScript domain definitions
        └── utils/           # Decimal formatting, date helpers, i18n dictionary
```

---

## Local Development Setup

### 1. Prerequisites
- Node.js `>= 20`
- MongoDB (local `mongod`, Docker, or **MongoDB Atlas**). For quick zero-config local evaluation without an external MongoDB daemon, set `USE_IN_MEMORY_DB=true` in `backend/.env`.

### 2. Backend Setup
```bash
cd backend
cp .env.example .env
# Edit .env with your MONGODB_URI and strong JWT secrets (min 32 characters)
npm install
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` requests automatically to `http://localhost:5001`.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description | Example |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment | `development` / `production` |
| `PORT` | Backend API port | `5001` |
| `MONGODB_URI` | MongoDB or Atlas connection string | `mongodb+srv://...` |
| `USE_IN_MEMORY_DB` | Dev/test fallback in-memory MongoDB | `false` |
| `JWT_ACCESS_SECRET` | Secret for short-lived access JWTs | `32+ char random string` |
| `JWT_REFRESH_SECRET` | Secret for refresh token JWTs | `32+ char random string` |
| `COOKIE_SECURE` | `true` in HTTPS production | `false` (dev) / `true` (prod) |
| `COOKIE_SAME_SITE` | Cookie SameSite policy (`lax` or `none` for cross-origin HTTPS) | `lax` |
| `CLIENT_URL` | Allowed frontend CORS origin(s), comma-separated | `https://app.example.com` |
| `EXCHANGE_RATE_API_URL` | Exchange rate base endpoint | `https://open.er-api.com/v6/latest` |
| `EXCHANGE_RATE_CACHE_TTL_HOURS` | Hours to cache rates in MongoDB | `6` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional SMTP credentials for password reset emails | — |

### Frontend (`frontend/.env`)
| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Backend REST base URL | `https://api.example.com/api` |

---

## MongoDB Atlas Configuration
1. Create a free M0 or dedicated cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with `readWrite` privileges on your database (`trackit`).
3. Add your backend host's IP addresses (or `0.0.0.0/0` if using dynamic cloud PaaS IPs with strong credentials) to **Network Access**.
4. Copy the SRV connection string into `MONGODB_URI`.

---

## Production Build & Deployment

### Backend (Render / Railway / Fly.io / VPS)
1. Set `NODE_ENV=production`, `MONGODB_URI`, strong `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`, `CLIENT_URL` (your deployed frontend HTTPS URL), `COOKIE_SECURE=true`, and `COOKIE_SAME_SITE=none` (if frontend and backend are on different domains) or `lax` (if sharing the same parent domain / reverse proxy).
2. Install & start:
   ```bash
   cd backend
   npm ci --omit=dev
   npm start
   ```

### Frontend (Vercel / Netlify / Cloudflare Pages)
1. Set `VITE_API_URL=https://your-api-domain.com/api`.
2. Build static assets:
   ```bash
   cd frontend
   npm ci
   npm run build
   ```
3. Configure SPA fallback rewrites so all routes resolve to `index.html`.

---

## REST API Reference

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password`, `DELETE /api/auth/account`
- **Transactions**: `GET /api/transactions`, `POST /api/transactions`, `GET /api/transactions/:id`, `PUT /api/transactions/:id`, `DELETE /api/transactions/:id`
- **Categories**: `GET /api/categories`, `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id`
- **Budgets**: `GET /api/budgets`, `POST /api/budgets`, `PUT /api/budgets/:id`, `DELETE /api/budgets/:id`
- **Analytics**: `GET /api/analytics/overview`, `GET /api/analytics/categories`, `GET /api/analytics/monthly`, `GET /api/analytics/yearly`
- **Settings**: `GET /api/settings`, `PUT /api/settings`
- **Currencies**: `GET /api/currencies`, `GET /api/currencies/rates`
- **Exports**: `GET /api/exports/csv`, `GET /api/exports/excel-csv`, `GET /api/exports/pdf`

---

## Testing

```bash
# Backend integration tests (runs with isolated in-memory MongoDB)
cd backend && npm test

# Frontend TypeScript check & production build
cd frontend && npm run build
```
