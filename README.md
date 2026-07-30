# Receipt Scanner App

A full-stack receipt scanning app: an Expo (React Native) mobile app + a Node.js/Express/MongoDB backend.

**Features**
- 🔐 Multi-user authentication (email/password, JWT) — every user only sees their own receipts
- 📷 Capture a receipt with the camera or upload one from the gallery
- 🧠 OCR processing (Tesseract.js) extracts store name, date, and total amount
- 🧾 Automatic **12% VAT** breakdown (vatable sales / VAT amount / total)
- 🏷️ Auto category detection (Groceries, Restaurant & Dining, Fuel, Health, Retail, Utilities, Entertainment, Others)
- 💾 Stored in MongoDB
- 📊 Dashboard: daily expenses + monthly totals
- 📈 Graph analytics: daily spending bar chart + category pie chart
- 📥 Excel export (.xlsx) of receipts for any month, with a category summary sheet

---

## Project structure

```
receipt-scanner/
├── backend/       # Express + MongoDB API, OCR processing, Excel export
└── mobile/        # Expo React Native app
```

---

## 1. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env`:

```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/receipt_scanner
VAT_RATE=0.12
JWT_SECRET=replace_with_a_long_random_string
JWT_EXPIRES_IN=30d
```

Generate a strong `JWT_SECRET` with, e.g.:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

- You need a running MongoDB instance. Easiest options:
  - Local: `mongod` (install MongoDB Community Server), or
  - Cloud: create a free cluster on MongoDB Atlas and paste its connection string into `MONGODB_URI`.

Start the server:

```bash
npm run dev     # with nodemon, auto-restarts on changes
# or
npm start
```

The API will run at `http://localhost:5000`. Test it: `GET http://localhost:5000/api/health`.

### API endpoints

**Auth (public)**

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` → creates account, returns `{ token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → returns `{ token, user }` |
| GET | `/api/auth/me` | 🔒 Returns the current user (used to validate a stored token) |

**Receipts & dashboard (all require `Authorization: Bearer <token>`, and are automatically scoped to the logged-in user)**

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/receipts/scan` | Upload image, run OCR + parsing + category detection (does NOT save) |
| POST | `/api/receipts` | Save a (confirmed/edited) receipt under the current user |
| GET | `/api/receipts` | List the current user's receipts (`from`, `to`, `category`, `page`, `limit`) |
| GET | `/api/receipts/:id` | Get one of the current user's receipts |
| PUT | `/api/receipts/:id` | Edit one of the current user's receipts |
| DELETE | `/api/receipts/:id` | Delete one of the current user's receipts |
| GET | `/api/dashboard/daily?date=YYYY-MM-DD` | Current user's daily totals + receipt list |
| GET | `/api/dashboard/monthly?year=&month=` | Current user's monthly total, daily breakdown, category breakdown |
| GET | `/api/dashboard/summary` | Current user's today total + this month's total |
| GET | `/api/export/excel?from=&to=&category=` | Download .xlsx export of the current user's receipts |

Every data route checks the JWT and filters/writes using the `userId` embedded in it — one user can never see or modify another user's receipts.

---

## 2. Mobile app setup

```bash
cd mobile
npm install
```

**Important:** open `src/api/api.js` and set `BASE_URL` to an address your phone/emulator can reach:

- Android emulator → `http://10.0.2.2:5000`
- iOS simulator → `http://localhost:5000`
- Physical device (Expo Go) → `http://<your-computer's-LAN-IP>:5000` (make sure your phone and computer are on the same Wi-Fi network, and your OS firewall allows inbound connections on port 5000)

The app opens on a **Login / Sign up** screen; create an account first (stored securely via JWT + `expo-secure-store` on the device), then you'll land on the main tabs (Receipts / Dashboard / Account). Use the Account tab to log out.

Then start Expo:

```bash
npx expo start
``

Scan the QR code with the Expo Go app (Android/iOS), or press `a` / `i` to launch an emulator/simulator.

---

## How the VAT calculation works

Philippine-style receipts are usually **VAT-inclusive**: the printed total already includes 12% VAT. The backend:

1. Tries to find explicitly printed "VAT" / "Vatable Sales" lines on the receipt via OCR text.
2. If not found, it computes them from the total:
   - `vatableSales = total / 1.12`
   - `vatAmount = total - vatableSales`

You can adjust the rate via the `VAT_RATE` environment variable on the backend.

---

## Notes & possible upgrades

- OCR runs entirely on-device to the server via Tesseract.js (no external paid API needed). For higher accuracy, you could swap in a cloud OCR service (Google Vision, AWS Textract, Azure Document Intelligence) inside `backend/utils/ocrParser.js`.
- Category detection is keyword-based (`backend/utils/categoryDetector.js`) — easy to extend with more store names/keywords, or replace with an ML classifier later.
- Auth uses JWTs stored on-device via `expo-secure-store` and passwords hashed with bcrypt. For production, also consider: refresh tokens, rate-limiting login attempts, email verification, and password-reset flows.
- For production, host images in cloud storage (S3, Cloudinary) instead of local disk.
