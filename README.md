# ClearBill AI

AI-powered invoice verification and discrepancy management platform built with the MERN stack (MongoDB, Express.js, React, Node.js).

## Business Problem

Finance teams manually cross-check vendor invoices against Purchase Orders (POs), leading to duplicate payments, unit price overcharges, quantity overbilling, arithmetic errors, and slow approvals. ClearBill AI automates document extraction and discrepancy detection while keeping all financial math and approval rules deterministic on the backend.

## Architecture & Key Design Decisions

- **Deterministic Verification vs. Probabilistic AI:**
  - **AI Layer** (`server/src/services/aiExtraction.service.js`) extracts structured JSON from PDFs/images (via Gemini, OpenAI, or `mock` mode) and generates plain-English discrepancy summaries.
  - **Deterministic Engine** (`server/src/services/verificationEngine.service.js`) validates all LLM outputs with `zod`, converts amounts to **integer cents** (`server/src/utils/money.js`), and deterministically checks duplicate file hashes (SHA-256), duplicate invoice numbers, arithmetic totals, and PO line-item prices/quantities.
- **Security & Auditability:**
  - JWT authentication with Role-Based Access Control (`ADMIN`, `REVIEWER`, `VIEWER`).
  - Strict `multer` MIME type (`PDF`, `PNG`, `JPEG`, `WEBP`) and 10 MB size limits.
  - Immutable `AuditLog` entries for vendor, PO, and invoice lifecycle events.
  - Atomic PO `billedQuantity` and status updates (`OPEN` → `PARTIALLY_BILLED` → `CLOSED`) upon invoice approval.

## Project Structure

```text
clearbill-ai/
├── server/                 # Node.js + Express + Mongoose API
│   ├── src/
│   │   ├── config/         # Env validation (zod) and MongoDB connection
│   │   ├── middlewares/    # Auth/RBAC, centralized errorHandler, multer upload, zod validate
│   │   ├── models/         # User, Vendor, PurchaseOrder, Invoice, AuditLog
│   │   ├── modules/        # auth, vendors, purchaseOrders, invoices, analytics
│   │   ├── services/       # aiExtraction, verificationEngine, auditLog
│   │   └── utils/          # AppError, asyncHandler, integer-cent money helpers
│   └── tests/              # Vitest + Supertest + mongodb-memory-server suites
└── client/                 # React 19 + Vite + Tailwind CSS v4
    └── src/
        ├── api/            # Axios client & endpoint services
        ├── components/     # ProtectedRoute, StatusBadge
        ├── context/        # AuthContext
        ├── layouts/        # DashboardLayout
        └── pages/          # Login, Dashboard, Vendors, PurchaseOrders, Invoices, InvoiceDetail
```

## Local Setup

### Prerequisites
- Node.js 20+
- MongoDB running locally (or MongoDB Atlas URI)

### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env
# Edit .env with your MONGODB_URI, JWT_SECRET, and optional AI_PROVIDER / AI_API_KEY
npm install
npm run dev
```
The API runs on `http://localhost:5000`.

### 2. Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```
The React app runs on `http://localhost:5173` and proxies `/api` and `/uploads` to `http://localhost:5000`.

## Running Tests & Builds

- **Backend tests** (unit tests for the deterministic engine + Supertest API integration tests):
  ```bash
  cd server
  npm test
  ```
- **Frontend production build:**
  ```bash
  cd client
  npm run build
  ```

## API Overview (`/api/v1`)

- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- `GET /vendors`, `POST /vendors`, `GET /vendors/:id`, `PATCH /vendors/:id`
- `GET /purchase-orders`, `POST /purchase-orders`, `GET /purchase-orders/:id`, `PATCH /purchase-orders/:id`
- `GET /invoices`, `POST /invoices/upload`, `POST /invoices`, `GET /invoices/:id`, `PATCH /invoices/:id`, `POST /invoices/:id/verify`, `POST /invoices/:id/decision`
- `GET /analytics/summary`
