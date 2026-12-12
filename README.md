# 🚗 GroupCar

**Buy a new car together. Save together.**

GroupCar is a group-buying platform for new cars in India. Buyers in the same city join a deal for the same car. When enough people join, the dealership gives everyone a lower group price.

> ₹10,00,000 car · 20 buyers · ₹9,45,000 group price · **₹55,000 saved per buyer**

<!-- Add 2-3 screenshots here, for example:
![Home page](docs/home.png)
-->

---

## How it works

1. **Join:** pick a car deal in your city and pay a small, refundable booking deposit (default ₹5,000).
2. **Unlock:** when the target number of buyers is reached before the deadline, the deal unlocks.
3. **Save:** buy the car directly from the dealership at the group price. If the target is missed, every deposit is refunded.

GroupCar is a technology marketplace. It does **not** sell cars. Invoicing, delivery, registration and the remaining payment happen directly with the dealership.

## Features

| Buyers | Dealers | Admins |
|---|---|---|
| Browse deals by city, brand, fuel and budget | Dealer dashboard for their own deals | Manage cars, dealers, cities and deals |
| Live progress bar and countdown | Submit price quotations | Approve or reject quotations |
| Join with phone OTP login | See consenting buyers after a deal unlocks | Process refunds, retry failed refunds |
| Request refunds from the dashboard | | Analytics and commission tracking |

## Tech stack

Next.js 14 (App Router) · TypeScript · Tailwind CSS · Prisma · SQLite (dev) / PostgreSQL (production) · Razorpay · Zod · MSG91 (SMS OTP)

## Quick start

You need [Node.js](https://nodejs.org) 20 or newer and [Git](https://git-scm.com).

```bash
git clone https://github.com/Vyam-jain21/groupcar.git
cd groupcar
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run db:push
npm run db:seed
npm run dev
```

Open **http://localhost:3000**. Before the first run, edit `.env` and set `NEXTAUTH_SECRET` to any text of at least 32 characters.

### Demo accounts (development only)

Log in with the phone number and the OTP **123456**.

| Role | Name | Phone |
|---|---|---|
| Buyer | Rahul Verma | `9123456789` |
| Dealer (Rohtak) | Rajesh Sharma | `9888888888` |
| Dealer (Delhi) | Vikram Malhotra | `9777777777` |
| Admin | GroupCar Ops | `9999999999` |

The seed data includes open, almost-unlocked, unlocked and expired deals, so you can try every flow.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm test` | Run the business and security tests (uses a separate `test.db`) |
| `npm run db:push` | Create or update database tables |
| `npm run db:seed` | Add sample data |

## Payments (test mode)

Without Razorpay keys, a built-in payment simulator is used so you can test checkout locally. To use real Razorpay **test** keys, set these in `.env`:

```
RAZORPAY_KEY_ID="rzp_test_..."
RAZORPAY_KEY_SECRET="..."
RAZORPAY_WEBHOOK_SECRET="..."
```

## Security highlights

- The `123456` OTP, the dev OTP display and the payment simulator are **disabled in production**.
- Phone OTPs are hashed, limited to 5 attempts, and rate limited per phone and per IP.
- Payments are checked on the server: signature, booking owner, order ID and amount.
- Webhooks are idempotent. Duplicate payments are recorded and refunded.
- Refunds are processed once, with automatic reconciliation against Razorpay before any retry.
- Public pages never show buyer names or phone numbers.
- The app refuses to start in production without strong secrets.

## Before going live

- [ ] Set `NEXTAUTH_SECRET` (32+ characters), `DATABASE_URL`, and the Razorpay keys and webhook secret
- [ ] Switch the Prisma datasource to PostgreSQL and use `prisma migrate deploy`
- [ ] Set `SMS_PROVIDER`, `MSG91_AUTH_KEY` and `MSG91_TEMPLATE_ID` (India also needs DLT template registration)
- [ ] Add the Razorpay webhook URL `/api/webhooks/razorpay` for `payment.captured` and `order.paid`
- [ ] Upgrade Next.js to a patched version (`npm audit`)
- [ ] Get a legal review of deposit handling (RBI payment-aggregator rules, GST, DPDP Act) before using real money

Never commit a real `.env` file.

## Project structure

```
prisma/                 database schema and seed data
src/app/                pages and API routes
src/server/services/    booking, payment and deal logic
src/lib/                auth, Razorpay, SMS and helpers
src/components/         UI components
tests/                  business and security tests
```

## Status

A working prototype. It is not production ready until the checklist above is complete.

## License

No license has been chosen yet. All rights reserved by the author.
