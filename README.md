# Last-Mile Delivery Tracker

This monorepo contains the complete frontend and backend codebase for the Last-Mile Delivery Tracker application.

**Repository:** https://github.com/RuchitaBabar/Last_Mile_Delivery.git

---

## Workspace Structure
- `/backend`: Node.js, Express, TypeScript, Prisma ORM (MySQL), Jest integration tests. Runs on port `5000`.
- `/frontend`: React (Vite), TypeScript, vanilla CSS. Runs on port `5173`.

---

## Setup & Running Locally

### 1. Database Setup (MySQL)
The backend requires a running MySQL database server (defaulting to port `3306`).
1. Create a database named `last_mile_delivery` on your MySQL server.
2. Set up the environment variables in `backend/.env` (see the Environment Configuration section below).

### 2. Backend Setup
Navigate into the `/backend` folder:
```bash
cd backend
npm install
```
Run Prisma migrations/client regeneration:
```bash
npx prisma generate
npx prisma db push
```
Run the comprehensive database seeder (initializes zones, pincodes, pricing rate cards, system admin/customer/agent accounts, and sample orders):
```bash
npx ts-node src/scripts/seed-data.ts
```
Start the development server:
```bash
npm run dev
```
To run Jest integration tests (39 test cases checking authorization, quoting, routing, and lifecycle states):
```bash
npm run test
```

### 3. Frontend Setup
Navigate into the `/frontend` folder:
```bash
cd frontend
npm install
npm run dev
```

---

## Deployment

### Frontend (Vercel)
1. Go to [vercel.com](https://vercel.com) and import the GitHub repo: `RuchitaBabar/Last_Mile_Delivery`.
2. Set **Root Directory** to `frontend`.
3. Framework preset: **Vite** (auto-detected from `vercel.json`).
4. Add environment variable:
   - `VITE_API_URL` = your Render backend URL (e.g. `https://last-mile-delivery-backend.onrender.com`)
5. Deploy. Vercel will assign a URL like `https://last-mile-delivery.vercel.app`.

### Backend (Render)
1. Go to [render.com](https://render.com) → **New** → **Blueprint** (or **Web Service**).
2. Connect the GitHub repo: `RuchitaBabar/Last_Mile_Delivery`.
3. Render reads the root `render.yaml` and creates the backend web service with `rootDir: backend`.
4. Set these environment variables in the Render dashboard:
   - `DATABASE_URL` — MySQL connection string (Render does not host MySQL; use PlanetScale, Aiven, Railway, or your own MySQL server)
   - `JWT_SECRET` — a long random secret string
   - `FRONTEND_URL` — your Vercel frontend URL (e.g. `https://last-mile-delivery.vercel.app`)
   - `EMAIL_SERVICE_API_KEY` — `dummy_api_key` for console-only email simulation
5. After the first deploy, push the schema and seed production data from your machine:
   ```bash
   cd backend
   DATABASE_URL="your_production_mysql_url" npx prisma db push
   DATABASE_URL="your_production_mysql_url" npx ts-node src/scripts/seed-data.ts
   ```
6. Copy the Render service URL (e.g. `https://last-mile-delivery-backend.onrender.com`) and set it as `VITE_API_URL` on Vercel, then redeploy the frontend.

See `backend/README.md` for additional Render deployment notes.

---

## Environment Configuration (`backend/.env`)

The backend configuration is managed via local `.env` variables:

- **`DATABASE_URL`**: The MySQL database connection string. Format: `mysql://<username>:<password>@<host>:<port>/last_mile_delivery`.
- **`JWT_SECRET`**: The secret signing key used by jsonwebtoken to sign and decode authentication tokens.
- **`PORT`**: The network port the Express server listens on (defaults to `5000`).
- **`FRONTEND_URL`**: The allowed origin URL used by the CORS security middleware (defaults to `http://localhost:5173`).
- **`EMAIL_SERVICE_API_KEY`**: An API key check for email integrations. If set to `dummy_api_key` or left blank, the server runs a simulated notifier printing email templates directly to the console log.
- **`SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS`**: *(Optional)* Nodemailer transport credentials for sending live emails when configured.

---

## Plain-English Rate Calculation Logic

Shipping charges are computed dynamically using a database-driven rate engine according to the following rules:

1. **Zone Detection**:
   - The engine looks up the pickup and drop pincodes in the `ZoneArea` mappings to identify their respective zones.
   - If `pickupZoneId === dropZoneId`, the delivery is classified as an **Intra-Zone** delivery.
   - If they differ, it is classified as an **Inter-Zone** delivery.
   
2. **Volumetric Weight**:
   - Volumetric weight is computed using the standard cubic dimension formula:
     $$\text{Volumetric Weight} = \frac{\text{Length (cm)} \times \text{Breadth (cm)} \times \text{Height (cm)}}{5000}$$
     
3. **Billing Weight Rule**:
   - The billable weight is the greater of the physical actual weight and the computed volumetric weight:
     $$\text{Billable Weight} = \max(\text{Actual Weight}, \text{Volumetric Weight})$$
     
4. **Base Pricing**:
   - The engine loads the active `RateCard` for the order's classification (`B2B` or `B2C`).
   - The Base Charge is computed by multiplying the Billable Weight by the appropriate zone rate (Intra-Zone rate or Inter-Zone rate):
     $$\text{Base Charge} = \text{Billable Weight} \times \text{Rate Applied}$$
     
5. **COD Surcharge**:
   - If the payment type selected is Cash on Delivery (`COD`), a fixed surcharge is appended to the total (defined on the rate card: e.g. ₹10.00 for B2C, ₹15.00 for B2B). Prepaid shipments have a surcharge of ₹0.00.
