# Dawarji ERP System

A comprehensive multi-tenant ERP (Enterprise Resource Planning) system for logistics and transportation management, built with modern web technologies.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Database Schema](#database-schema)
- [API Endpoints](#api-endpoints)
- [Frontend Pages](#frontend-pages)
- [Installation](#installation)
- [Usage](#usage)
- [Multi-Tenancy](#multi-tenancy)
- [Security](#security)
- [Future Development](#future-development)

## 🎯 Overview

Dawarji is a complete ERP solution designed for transportation and logistics companies. The system implements a robust multi-tenant architecture where each company operates in complete isolation while sharing the same infrastructure. The application supports a hierarchical user management system with four distinct roles.

### 🎭 User Roles

- **SUPER_ADMIN**: System-wide administrator managing all companies
- **COMPANY_MANAGER**: Company administrator managing their organization's data
- **REPARTITEUR**: Can create and manage transporteurs within their company
- **TRANSPORTEUR**: End-user for transportation operations

## ✨ Features

### 🏢 Company Management
- Company registration and management (SUPER_ADMIN only)
- Automatic data isolation per company
- Company-specific user management

### 👥 User Management
- Role-based access control (RBAC)
- Hierarchical user creation permissions
- Company-based user isolation

### 📦 Product & Inventory
- Product catalog management
- Stock level tracking
- Low stock alerts
- Unit price management

### 🛒 Order Management
- Complex order creation with multiple products
- Real-time price calculations
- Order status tracking (Pending, In Progress, Completed, Cancelled)
- Client and transporteur assignment

### 👨‍💼 Client Management
- Client database with contact information
- Search and filtering capabilities
- Company-specific client isolation

### 💰 Expense Tracking
- Expense logging with descriptions
- Location tracking
- Date-based filtering
- Company-specific expense isolation

### 📊 Dashboard Analytics
- Role-specific dashboards
- KPI tracking (revenue, expenses, orders, clients)
- Monthly trends and charts
- Low stock alerts
- Recent activity feeds

### 🔍 Advanced Filtering & Search
- Real-time search across all entities
- Date range filtering
- Multi-criteria filtering
- Pagination with customizable page sizes

## 🛠️ Tech Stack

### Backend
- **Runtime**: Node.js with Express.js
- **Database**: MySQL with Prisma ORM
- **Authentication**: JWT (JSON Web Tokens)
- **Validation**: Joi
- **Security**: Helmet, CORS, Rate Limiting

### Frontend
- **Framework**: React 18 with TypeScript
- **Styling**: Tailwind CSS
- **State Management**: React Context API
- **HTTP Client**: Axios
- **Routing**: React Router v6
- **Build Tool**: Vite

### Development Tools
- **Database Migrations**: Prisma Migrate
- **API Testing**: Postman/Insomnia
- **Version Control**: Git
- **Package Management**: npm

## 🏗️ Architecture

### Backend Architecture
```
backend/
├── src/
│   ├── controllers/     # Business logic (8 controllers)
│   ├── routes/         # API route definitions (8 routes)
│   ├── middlewares/    # Auth, validation, error handling
│   ├── services/       # Business services (auth service)
│   ├── utils/          # JWT utilities, validation schemas
│   └── config/         # Database configuration
├── prisma/
│   ├── schema.prisma   # Database schema with 8 models
│   └── migrations/     # Database migration files
└── server.js          # Express app entry point
```

### Frontend Architecture
```
dashboard/
├── src/
│   ├── components/     # Reusable UI components (6 components)
│   ├── pages/         # Page components (8 pages)
│   ├── services/      # API service layer
│   ├── contexts/      # React Context for auth
│   ├── hooks/         # Custom hooks (useFetch)
│   └── types.ts       # TypeScript type definitions
└── App.tsx           # Main application component
```

## 🗄️ Database Schema

### Core Models

#### Company
```prisma
model Company {
  id        Int      @id @default(autoincrement())
  name      String   @unique
  email     String   @unique
  phone     String?
  address   String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  users     User[]
  clients   Client[]
  commandes Commande[]
  ventes    Vente[]
  depenses  Depense[]
  produits  Produit[]

  @@map("companies")
}
```

#### User
```prisma
model User {
  id        Int      @id @default(autoincrement())
  name      String
  email     String   @unique
  password  String
  role      UserRole
  companyId Int?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  company         Company?        @relation(fields: [companyId], references: [id], onDelete: SetNull)
  commandes       Commande[]
  ventes          Vente[]
  depenses        Depense[]
  managedUsers    User[]         @relation("UserHierarchy")

  @@map("users")
}
```

#### Product (Produit)
```prisma
model Produit {
  id           Int            @id @default(autoincrement())
  productName  String
  quantity     Int            @default(0)
  unitPrice    Decimal        @db.Decimal(10, 3)
  description  String?
  companyId    Int
  createdAt    DateTime       @default(now())
  updatedAt    DateTime       @updatedAt

  company      Company        @relation(fields: [companyId], references: [id], onDelete: Cascade)
  commandeProduits CommandeProduit[]

  @@map("produits")
}
```

#### Order (Commande)
```prisma
model Commande {
  id            Int            @id @default(autoincrement())
  clientId      Int
  transporteurId Int
  totalPrice    Decimal        @db.Decimal(10, 3)
  description   String?
  status        OrderStatus    @default(pending)
  date          DateTime       @default(now())
  companyId     Int
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  client        Client         @relation(fields: [clientId], references: [id])
  transporteur  User           @relation(fields: [transporteurId], references: [id])
  company       Company        @relation(fields: [companyId], references: [id], onDelete: Cascade)
  commandeProduits CommandeProduit[]

  @@map("commandes")
}
```

#### Client
```prisma
model Client {
  id        Int      @id @default(autoincrement())
  name      String
  email     String?
  phone     String?
  address   String?
  companyId Int
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  company   Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  commandes Commande[]

  @@unique([email, companyId])
  @@map("clients")
}
```

#### Expense (Depense)
```prisma
model Depense {
  id          Int      @id @default(autoincrement())
  description String
  localisation String?
  amount      Decimal  @db.Decimal(10, 3)
  date        DateTime @default(now())
  transporteurId Int?
  companyId   Int
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  transporteur User?   @relation(fields: [transporteurId], references: [id])
  company      Company @relation(fields: [companyId], references: [id], onDelete: Cascade)

  @@map("depenses")
}
```

### Enums
```prisma
enum UserRole {
  SUPER_ADMIN
  COMPANY_MANAGER
  REPARTITEUR
  TRANSPORTEUR
}

enum OrderStatus {
  pending
  in_progress
  completed
  cancelled
}
```

### Junction Table
```prisma
model CommandeProduit {
  id         Int @id @default(autoincrement())
  commandeId Int
  produitId  Int
  quantity   Int

  commande   Commande @relation(fields: [commandeId], references: [id], onDelete: Cascade)
  produit    Produit  @relation(fields: [produitId], references: [id])

  @@unique([commandeId, produitId])
  @@map("commande_produits")
}
```

## 🔗 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login

### Dashboard
- `GET /api/dashboard` - Get role-specific dashboard data

### Companies (SUPER_ADMIN only)
- `GET /api/companies` - List all companies
- `GET /api/companies/:id` - Get company details
- `POST /api/companies` - Create company
- `PUT /api/companies/:id` - Update company
- `DELETE /api/companies/:id` - Delete company

### Users
- `GET /api/users` - List users (filtered by company/role)
- `GET /api/users/:id` - Get user details
- `POST /api/users` - Create user
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Clients
- `GET /api/clients` - List clients (paginated, filtered)
- `GET /api/clients/:id` - Get client details
- `POST /api/clients` - Create client
- `PUT /api/clients/:id` - Update client
- `DELETE /api/clients/:id` - Delete client

### Orders (Commandes)
- `GET /api/commandes` - List orders (paginated, filtered)
- `GET /api/commandes/:id` - Get order details
- `POST /api/commandes` - Create order
- `PUT /api/commandes/:id` - Update order
- `DELETE /api/commandes/:id` - Delete order

### Products (Produits)
- `GET /api/produits` - List products (paginated, filtered)
- `GET /api/produits/:id` - Get product details
- `POST /api/produits` - Create product
- `PUT /api/produits/:id` - Update product
- `DELETE /api/produits/:id` - Delete product

### Expenses (Depenses)
- `GET /api/depenses` - List expenses (paginated, filtered)
- `POST /api/depenses` - Create expense
- `PUT /api/depenses/:id` - Update expense
- `DELETE /api/depenses/:id` - Delete expense

### Sales (Ventes)
- `GET /api/ventes` - List sales (paginated)
- `POST /api/ventes` - Create sale

## 🖥️ Frontend Pages

### Authentication
- **Login** (`/login`) - User authentication

### Dashboard
- **Dashboard Home** (`/dashboard`) - Role-specific analytics and KPIs

### Management Pages
- **Companies** (`/companies`) - Company management (SUPER_ADMIN only)
- **Users** (`/users`) - User management with role-based permissions
- **Clients** (`/clients`) - Client database management
- **Orders** (`/commandes`) - Order creation and management
- **Stock** (`/produits`) - Product inventory management
- **Expenses** (`/depenses`) - Expense tracking

## 🚀 Installation

### Prerequisites
- Node.js 18+
- MySQL 8.0+
- npm or yarn

### Backend Setup
```bash
cd backend
npm install
# Configure database connection in .env
npm run db:migrate  # Apply database migrations
npm start          # Start development server on port 5000
```

### Frontend Setup
```bash
cd dashboard
npm install
npm run dev        # Start development server on port 5173
```

### Environment Configuration
Create `.env` file in backend directory:
```env
DATABASE_URL="mysql://username:password@localhost:3306/dawarji"
JWT_SECRET="your-super-secret-jwt-key"
PORT=5000
```

## 📖 Usage

### User Registration Flow
1. SUPER_ADMIN creates companies
2. SUPER_ADMIN creates COMPANY_MANAGER for each company
3. COMPANY_MANAGER creates REPARTITEUR and TRANSPORTEUR users
4. REPARTITEUR can create additional TRANSPORTEUR users

### Order Creation Process
1. Select client from searchable dropdown
2. Select transporteur from searchable dropdown
3. Add products with quantities (real-time price calculation)
4. Add optional description
5. Submit order (automatically assigns to user's company)

### Dashboard Analytics
- **SUPER_ADMIN**: System-wide metrics, top companies, order status breakdown
- **COMPANY_MANAGER**: Company-specific KPIs, low stock alerts, recent orders, team management

## 🏢 Multi-Tenancy Implementation

### Data Isolation Strategy
- All data models include `companyId` field
- Automatic company assignment on data creation
- Database-level constraints prevent cross-company data access
- API middleware enforces company-based filtering

### Company Assignment Rules
```javascript
// SUPER_ADMIN can specify companyId when creating users
if (role === 'SUPER_ADMIN') {
  userCompanyId = companyId ? parseInt(companyId) : null;
} else {
  // Non-SUPER_ADMIN users auto-assign to their company
  userCompanyId = req.user.companyId;
}
```

### Access Control Matrix

| Role | Companies | Users | Clients | Orders | Products | Expenses |
|------|-----------|-------|---------|--------|----------|----------|
| SUPER_ADMIN | CRUD | CRUD (all) | - | - | - | - |
| COMPANY_MANAGER | - | CRUD (company) | CRUD | CRUD | CRUD | CRUD |
| REPARTITEUR | - | Create (TRANSPORTEUR) | CRUD | CRUD | CRUD | CRUD |
| TRANSPORTEUR | - | - | - | - | - | CRUD |

## 🔐 Security

### Authentication & Authorization
- JWT-based stateless authentication
- Password hashing with bcrypt
- Role-based access control (RBAC)
- Company-based data isolation

### API Security
- Helmet for HTTP headers security
- CORS configuration
- Rate limiting
- Input validation with Joi
- SQL injection prevention via Prisma ORM

### Data Protection
- Company data isolation prevents unauthorized access
- Cascade deletion for company removal
- Soft constraints on user-company relationships

## 🔮 Future Development

### 🚗 Transporteur Mobile App (Next Phase)
- **React Native** or **Flutter** mobile application
- **Real-time GPS tracking** for transporteurs
- **Order assignment and status updates**
- **Offline capability** for remote areas
- **Push notifications** for new assignments
- **Photo capture** for delivery proof
- **Digital signatures** for order completion

### Planned Features
- **Audit Logging**: Track all data changes
- **Advanced Reporting**: PDF/Excel export capabilities
- **Email Notifications**: Automated alerts
- **Two-Factor Authentication (2FA)**
- **API Rate Limiting**: Per-user limits
- **Backup & Restore**: Automated database backups
- **Real-time Notifications**: WebSocket integration
- **Advanced Analytics**: Custom dashboard widgets

### Mobile App Architecture
```
mobile-app/
├── src/
│   ├── screens/        # App screens (Login, Orders, Profile, etc.)
│   ├── components/     # Reusable UI components
│   ├── services/       # API integration, GPS, notifications
│   ├── contexts/       # App state management
│   ├── utils/          # Helpers, constants, storage
│   └── types/          # TypeScript definitions
├── android/           # Android-specific code
├── ios/              # iOS-specific code
└── package.json      # Dependencies and scripts
```

### Mobile App Features
- **Order Management**: View assigned orders, update status
- **GPS Integration**: Real-time location tracking
- **Offline Mode**: Cache orders for offline access
- **Camera Integration**: Photo capture for deliveries
- **Push Notifications**: New order assignments


---

## 📞 Support

For development questions or issues, refer to the codebase structure and API documentation above.

## 📝 License

This project is part of the Dawarji ERP system development.

---

**Last Updated**: May 5, 2026
**Current Phase**: Backend & Dashboard Complete
**Next Phase**: Transporteur Mobile App Development</content>
<parameter name="filePath">c:\Users\bouzi\Desktop\PFE\Dawarji\README.md