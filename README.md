# GroupCar — India's Group Car Buying Platform

> **"Buy Together. Save Together."**  
> India's premier collective automotive marketplace connecting local car buyers with authorized brand dealerships to unlock wholesale group pricing.

---

## 1. Project Overview & Business Logic

GroupCar solves the solitary stress and opacity of negotiating new car purchases in India. Instead of one individual bargaining at a showroom, verified buyers in the same city (e.g. Rohtak, Delhi NCR) pool together for the same car model. When enough buyers join with refundable booking deposits, the platform unlocks special discounted group tariffs agreed with authorized dealerships.

### Example Economics
- **Standard Ex-Showroom Price:** ₹10,00,000
- **Required Group Target:** 20 Buyers
- **Authorized Dealership Group Price:** ₹9,45,000
- **Direct Individual Savings:** ₹55,000
- **Total Campaign Customer Savings:** ₹11,00,000
- **Refundable Booking Deposit:** ₹5,000

### Important Business & Compliance Principle
GroupCar is a technology marketplace and group-buying facilitator. It **does not sell, broker, or own motor vehicles**. All vehicle invoicing, delivery, remaining payment, state RTO registration, warranties, and insurance are finalized directly at the authorized OEM brand showroom. Indicative group discounts are clearly labeled and require written dealership quotation approval.

---

## 2. Core Features

### A. Buyer Experience
- **City-First Deals Discovery:** Filter and search deals in Rohtak, Delhi NCR, and surrounding regions.
- **Multi-Facet Filters & Sorting:** Filter by Brand, Fuel Type, Transmission, Budget Range, and Campaign Status; sort by highest savings, lowest group price, popularity, or ending soonest.
- **Automotive Pricing Breakdown:** Transparent Indian price calculator detailing Ex-showroom, state RTO estimates (~8%), 1+3 year insurance, accessories/Fastag, net on-road, deposit paid, and showroom payable balance.
- **Deposit Security (100% Refundable):** ₹5,000 refundable security deposit collected via Razorpay in INR.
- **Real-Time Group Progress:** Dynamic progress bar showing confirmed paid buyers vs. required threshold.
- **Deal Countdown:** Live countdown timers with automated transition to expired if the target is not reached before deadline.
- **WhatsApp Dynamic Sharing:** 1-click sharing of deals to friends or local automotive buyer groups with pre-filled invitations and dynamic links.
- **Personalized Buyer Dashboard:** Track joined campaigns, view payment receipts, access showroom handover instructions for unlocked deals, and submit refund requests on expired campaigns.

### B. Dealership Portal
- **Territory Showroom Management:** Dealers view campaigns assigned to their showroom and city.
- **Quotation Submission:** Dealers submit formal group quotations specifying proposed ex-showroom tariffs, vehicle batch size, validity window, free perks (e.g. 3-Year RSA, mats, teflon coating), and delivery commitments.
- **Buyer Privacy & Data Protection:** Customer contact information is strictly protected and only released once the deal reaches target and transitions to `UNLOCKED`.
- **Batch Delivery Management:** Export confirmed buyer allotment lists with verified booking deposit timestamps.

### C. Platform Administration
- **Executive Analytics:** Visual charts using Recharts for daily booking volume, collections, and brand coverage.
- **Deal Lifecycle Control:** Launch new deals, update milestones, or cancel deals with automated refund eligibility.
- **Quotation Approvals:** Approve dealer quotations to automatically update official customer-facing group prices.
- **Dealer Governance:** Approve or suspend dealership franchises.
- **Refund Gateway Execution:** Process customer refund requests through Razorpay API with idempotency and audit logs.
- **Immutable Audit Trails:** Complete chronological logging of logins, payments, deals unlocked, quotations, and refunds.

---

## 3. Technology Stack

- **Frontend:** Next.js 14 App Router, TypeScript, Tailwind CSS, Lucide React icons, Recharts.
- **Backend:** Next.js Server Actions & API Routes, TypeScript, Prisma ORM.
- **Database:** SQLite for local zero-dependency development (`file:./dev.db`), easily switchable to PostgreSQL in production via `DATABASE_URL`.
- **Authentication:** Passwordless Phone OTP with console delivery in development and secure HTTP-only JWT session cookies (`jose`).
- **Payments:** Razorpay Test Mode integration, HMAC-SHA256 signature verification, webhook processing, refund API, and built-in Development Test Payment Simulator.

---

## 4. Getting Started Locally

### Prerequisites
- Node.js `v18.17.0` or higher (Tested with Node `v24.14.0`)
- npm `v9.0.0` or higher

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env

# 3. Synchronize database schema
npm run db:push

# 4. Seed realistic Indian automotive demo data
npm run db:seed

# 5. Run automated test suites
npm test

# 6. Start development server
npm run dev
```

The application will be live at: **`http://localhost:3000`**

---

## 5. Pre-configured Demo Accounts

Use the **"Switch Role"** button in the navigation header, or sign in using phone OTP:

| Role | Name | Phone Number | OTP Code | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Buyer** | Rahul Verma | `9123456789` | `123456` | Joined in Nexon Rohtak and Creta Delhi |
| **Dealer (Rohtak)** | Rajesh Sharma | `9888888888` | `123456` | Shree Ram Tata Motors (Rohtak) |
| **Dealer (Delhi)** | Vikram Malhotra | `9777777777` | `123456` | Apex Hyundai Plaza (South Delhi) |
| **Dealer (Delhi)** | Amit Verma | `9666666666` | `123456` | DD Motors Maruti Arena (Okhla) |
| **Platform Admin** | GroupCar Ops | `9999999999` | `123456` | Super Administrator with full control |

> **Development OTP Note:** In local development, the 6-digit OTP code is logged directly to the server terminal. You can also use code `123456` or the displayed test code for instant access.

---

## 6. Seeded Deals & Testing Scenarios

1. **Tata Nexon (Rohtak) — OPEN:** 14/20 buyers joined. Indicative group price ₹9,45,000 (Save ₹55,000). Perfect for testing the booking checkout flow!
2. **Hyundai Creta (Delhi) — UNLOCKED:** 15/15 target reached! Approved dealer quotation active. Demonstrates showroom instructions and authorized buyer allotment release.
3. **Mahindra XUV 3XO (Delhi) — ALMOST UNLOCKED:** 19/20 buyers joined. Joining this deal with 1 buyer immediately triggers Rule 3 and unlocks the deal!
4. **Kia Seltos (Delhi) — EXPIRED:** Campaign ended without meeting threshold. Demonstrates Rule 4 & 8: bookings are marked `REFUND_ELIGIBLE`, buyer can request refund, and admin can process it.
5. **Maruti Suzuki Brezza (Rohtak) — OPEN:** 8/18 buyers joined.
6. **Tata Nexon (Delhi) — OPEN:** 6/15 buyers joined.

---

## 7. Razorpay Test Configuration & Dev Simulator

In `.env`, configure your Razorpay Test API keys:
```env
RAZORPAY_KEY_ID="rzp_test_YOUR_KEY_ID"
RAZORPAY_KEY_SECRET="YOUR_KEY_SECRET"
RAZORPAY_WEBHOOK_SECRET="YOUR_WEBHOOK_SECRET"
```

### Development Payment Simulator
If Razorpay keys are not provided or remain at demo placeholders, GroupCar automatically falls back to the **Development Payment Simulator**. It performs full server-side order generation, test transaction logging, idempotency checks, and deal unlocking without charging real cards.

---

## 8. Critical Business Rules Implemented

- **Rule 1: One booking per buyer per deal:** Enforced at the Prisma schema level with a compound unique index `@@unique([userId, dealId])` and server-side checks.
- **Rule 2: Only paid bookings count:** Only verified payments (`paymentStatus: 'PAID'`) count towards target.
- **Rule 3: Transactional deal unlocking:** When paid count hits target, the deal status shifts to `UNLOCKED`, timestamps are recorded, and buyers and dealers are notified.
- **Rule 4: Safe deal expiry:** Expired deals stop new bookings, transition to `EXPIRED`, and flag paid bookings as `REFUND_ELIGIBLE`.
- **Rule 5: Dealer quotation governance:** Separate fields for indicative group price, dealer proposed price, and admin approved price.
- **Rule 6: Admin deal cancellation:** Admin can cancel deals with audit logs; buyers are marked eligible for 100% refund.
- **Rule 7: Webhook & payment idempotency:** Double submissions or duplicate webhooks return cleanly without double-counting.
- **Rule 8: Refund safety state machine:** Transitions through `REFUND_ELIGIBLE` -> `REFUND_REQUESTED` -> `REFUND_PROCESSING` -> `REFUNDED` with gateway references.

---

## 9. Production Build & Deployment

To verify the production build:
```bash
npm run build
npm run start
```
Switch to PostgreSQL for production by setting `DATABASE_URL="postgresql://user:password@host:5432/groupcar"` and updating `provider = "postgresql"` in `prisma/schema.prisma`.

---

## 10. Production checklist

Before deploying GroupCar to a live production environment, verify every item below:

### 1. Required Environment Variables
In production (`NODE_ENV=production`), the application validates startup secrets and throws an error if any required variable is missing or left at a placeholder:
- `DATABASE_URL`: Production PostgreSQL connection URI (e.g., Supabase, Neon, AWS RDS).
- `NEXTAUTH_SECRET`: Cryptographically random secret of **at least 32 characters** used to sign JWT sessions and hash OTPs (`openssl rand -base64 32`).
- `RAZORPAY_KEY_ID`: Live Razorpay Key ID (e.g., `rzp_live_...`).
- `RAZORPAY_KEY_SECRET`: Live Razorpay Key Secret.
- `RAZORPAY_WEBHOOK_SECRET`: Webhook signing secret matching the Razorpay dashboard configuration.
- `SMS_PROVIDER`: Set to `"msg91"` in production for real SMS OTP delivery.
- `MSG91_AUTH_KEY` & `MSG91_TEMPLATE_ID`: Required when `SMS_PROVIDER="msg91"`. **India DLT Note:** Sending OTP SMS in India requires an approved SMS provider account (such as MSG91) and TRAI **DLT (Distributed Ledger Technology) entity & template registration** before OTPs will be delivered to users.
- Never commit a real `.env` file to version control (`.gitignore` excludes `.env` and `.env*` while keeping `.env.example`).

### 2. Switch Prisma Datasource to PostgreSQL
Before deploying, update `prisma/schema.prisma` to change the datasource `provider` from `"sqlite"` to `"postgresql"` and run your PostgreSQL schema migrations against `DATABASE_URL`.

### 3. Configure Razorpay Webhook URL
In the Razorpay Dashboard under **Webhooks**, configure your production endpoint URL to `/api/webhooks/razorpay` (e.g., `https://yourdomain.com/api/webhooks/razorpay`), enable `payment.captured` and `order.paid` events, and set the exact same secret in `RAZORPAY_WEBHOOK_SECRET`.

### 4. Development Bypasses Disabled in Production
When `NODE_ENV` is `"production"`:
- The universal `"123456"` OTP bypass and `devOtp` response field are completely disabled, and IP/phone rate limits are enforced via the database.
- The `/api/payments/simulate-dev` payment simulator strictly returns `403 Forbidden`.
- Demo UI banners, role-switcher menus, and 1-click demo login shortcuts are hidden and disabled.

### 5. Automated Verification & Testing Commands
```bash
# Run isolated security & business logic test suite against test.db:
npm test

# Verify production build compilation and static optimization:
npm run build
```

### 6. Legal & RBI Payment-Aggregator Review
- **Marketplace Facilitator Status:** GroupCar acts solely as an intermediary technology marketplace connecting buyers with authorized OEM dealerships and does not buy, sell, inventory, or register vehicles.
- **Legal & RBI Review:** Refundable booking deposits collected from customers require formal legal and Reserve Bank of India (RBI) payment-aggregator / nodal-account compliance review before collecting real money in production.
- **Showroom Handover & Invoicing:** Final vehicle invoices, RTO registration, road tax, insurance, and delivery are handled exclusively between the authorized dealership and the buyer.
