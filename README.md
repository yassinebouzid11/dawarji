# Dawarji

Dawarji is a multi-company platform for managing distribution operations: clients, delivery orders, inventory, direct sales, expenses, credit payments, and reporting. It includes a web dashboard for managers and dispatchers with a mobile app for transporters.

## Some screenshots

### Web Dashboard

| Sign in | Manager dashboard |
|:--:|:--:|
| <img src="dashboard/public/readme_img/login.png" alt="Dawarji dashboard sign-in" width="480"> | <img src="dashboard/public/readme_img/managerDash.png" alt="Manager dashboard overview" width="480"> |

| Orders | Add a client |
|:--:|:--:|
| <img src="dashboard/public/readme_img/commande.png" alt="Order management page" width="480"> | <img src="dashboard/public/readme_img/addClient.png" alt="Add client form with map" width="360"> |

| Demand forecast | Daily report |
|:--:|:--:|
| <img src="dashboard/public/readme_img/prevision.png" alt="AI demand forecast" width="480"> | <img src="dashboard/public/readme_img/rapportQuotidien.png" alt="Daily operations report" width="480"> |

### Transporter Mobile App

| Sign in | Client list |
|:--:|:--:|
| <img src="mobile-app/public/readme_img/login_app.jpg" alt="Transporter app sign-in" width="220"> | <img src="mobile-app/public/readme_img/client_app.jpg" alt="Mobile client list with credit balances" width="220"> |

| Order details | Client credit |
|:--:|:--:|
| <img src="mobile-app/public/readme_img/commandeDetail_app.jpg" alt="Mobile delivery order details" width="220"> | <img src="mobile-app/public/readme_img/creditDetail_app.jpg" alt="Client credit and payment history" width="220"> |

| Orders list | Direct sale details |
|:--:|:--:|
| <img src="mobile-app/public/readme_img/optimizedRoute.jpg" alt="Optimized delivery route" width="220"> | <img src="mobile-app/public/readme_img/venteDetail_app.jpg" alt="Mobile direct sale details" width="220"> |



| Sign in | Client list |
|:--:|:--:|
| <img src="mobile-app/public/readme_img/login_app.jpg" alt="Transporter app sign-in" width="220"> | <img src="mobile-app/public/readme_img/client_app.jpg" alt="Mobile client list with credit balances" width="220"> |

| Client credit | Orders list |
|:--:|:--:|
| <img src="mobile-app/public/readme_img/creditDetail_app.jpg" alt="Client credit and payment history" width="220"> | <img src="mobile-app/public/readme_img/optimizedRoute.jpg" alt="Optimized delivery route" width="220"> |

| Order details | Direct sale details |
|:--:|:--:|
| <img src="mobile-app/public/readme_img/commandeDetail_app.jpg" alt="Mobile delivery order details" width="220"> | <img src="mobile-app/public/readme_img/venteDetail_app.jpg" alt="Mobile direct sale details" width="220"> |

## Applications

| Project | Purpose | Main technologies |
|---|---|---|
| `backend/` | REST API, authentication, business logic, real-time events, and database access | Node.js, Express, Prisma, MySQL, Socket.IO |
| `dashboard/` | Company management and reporting dashboard | React, TypeScript, Vite, Tailwind CSS |
| `mobile-app/` | Delivery, stock, sales, expense, and payment workflows for transporters | React Native, Expo, TypeScript |
| `qa-tests/` | Dashboard browser-based acceptance tests | Java, Maven, Selenium, Cucumber |
| `mobile-app-automation/` | Mobile device automation and Allure reports | WebdriverIO, Appium, TypeScript |

The API uses role-based access (`SUPER_ADMIN`, `COMPANY_MANAGER`, `REPARTITEUR`, and `TRANSPORTEUR`) and scopes company data by tenant. It also provides credit tracking, notifications, audit logs, subscriptions, daily reports, and AI-assisted product demand forecasts.

## Requirements

- Node.js and npm
- MySQL
- Android Studio and an Android emulator or device for mobile development
- JDK 17+ and Maven for `qa-tests/`
- Appium and the UiAutomator2 driver for `mobile-app-automation/`

## Local Setup

### 1. Configure MySQL and the backend

Create a MySQL database, then create `backend/.env` with your local settings. Do not commit this file or put real credentials in the README.

```dotenv
DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/dawarji"
JWT_SECRET="replace-with-a-long-random-secret"
JWT_EXPIRES_IN="3d"
PORT=5000

# Optional: enable AI demand forecasting
GEMINI_API_KEY="your-google-ai-api-key"
GEMINI_MODEL="gemini-3.5-flash"

# Optional: initial super-admin account used by the seed script
SEED_SUPER_ADMIN_EMAIL="admin@example.com"
SEED_SUPER_ADMIN_PASSWORD="replace-this-password"
SEED_SUPER_ADMIN_NAME="Super Admin"
```

Install dependencies, generate the Prisma client, and apply the checked-in migrations:

```bash
cd backend
npm install
npm run prisma:generate
npx prisma migrate deploy
npm run seed:superadmin
npm run dev
```

The API listens on `http://localhost:5000`; its health endpoint is `http://localhost:5000/api/health`. For local schema development, `npm run prisma:migrate` runs `prisma migrate dev` and can create migrations. To apply existing migrations in another environment, use `npx prisma migrate deploy` from `backend/`.

### 2. Run the dashboard

In a second terminal:

```bash
cd dashboard
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to the local backend on port `5000`.

### 3. Run the mobile app

Set `EXPO_PUBLIC_API_URL` to the backend URL reachable from the emulator or phone, then start Expo:

```bash
cd mobile-app
npm install
```

```powershell
$env:EXPO_PUBLIC_API_URL="http://10.0.2.2:5000"
npm start
```

`10.0.2.2` is the Android emulator's host-machine address. For a physical device, use your computer's LAN IP (for example, `http://192.168.1.25:5000`) and ensure both devices can reach each other. `EXPO_PUBLIC_API_URL` overrides the fallback URL in the Expo app configuration.

The thermal ticket printer uses native Bluetooth code and requires an Expo development build; it is not available in Expo Go. See [mobile-app/PRINTING.md](mobile-app/PRINTING.md) for printer setup and build instructions.

## Testing

Build the dashboard:

```bash
cd dashboard
npm run build
```

Run the Selenium/Cucumber dashboard suite from `qa-tests/`:

```bash
cd qa-tests
mvn test
```

Run the WebdriverIO/Appium mobile suite from `mobile-app-automation/` after setting up an Android device and Appium:

```bash
cd mobile-app-automation
npm install
npx appium driver install uiautomator2
npx wdio run wdio.conf.ts
```

See [qa-tests/README.md](qa-tests/README.md) and [mobile-app-automation/README.md](mobile-app-automation/README.md) for test configuration, prerequisites, and report commands. Mobile thermal printing details are in [mobile-app/PRINTING.md](mobile-app/PRINTING.md).
