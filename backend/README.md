# Dawarji Backend

Backend for Dawarji - Intelligent platform for tracking sales and expenses by truck fleet.

## Features

- User authentication with JWT
- Role-based access control (Super Admin, Admin, Repartiteur, Transporteur)
- CRUD operations for Users, Clients, Commandes, Ventes, Depenses, Stocks
- Data validation with Joi
- Security with Helmet and rate limiting
- Pagination and filtering
- MySQL database with Prisma ORM

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up MySQL database and update `.env` file:
   ```
   DATABASE_URL="mysql://username:password@localhost:3306/dawarji_db"
   JWT_SECRET="your_super_secret_jwt_key_here"
   JWT_EXPIRES_IN="7d"
   PORT=5000
   ```

3. Generate Prisma client and run migrations:
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   ```

4. Start the server:
   ```bash
   npm run dev
   ```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user

### Users
- `GET /api/users` - Get all users (Super Admin, Admin)
- `GET /api/users/:id` - Get user by ID
- `POST /api/users` - Create user
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Clients
- `GET /api/clients` - Get all clients
- `GET /api/clients/:id` - Get client by ID
- `POST /api/clients` - Create client
- `PUT /api/clients/:id` - Update client
- `DELETE /api/clients/:id` - Delete client

### Commandes
- `GET /api/commandes` - Get all commandes
- `GET /api/commandes/:id` - Get commande by ID
- `POST /api/commandes` - Create commande
- `PUT /api/commandes/:id` - Update commande
- `DELETE /api/commandes/:id` - Delete commande

### Ventes
- `GET /api/ventes` - Get all ventes
- `GET /api/ventes/:id` - Get vente by ID
- `POST /api/ventes` - Create vente
- `PUT /api/ventes/:id` - Update vente
- `DELETE /api/ventes/:id` - Delete vente

### Depenses
- `GET /api/depenses` - Get all depenses
- `GET /api/depenses/:id` - Get depense by ID
- `POST /api/depenses` - Create depense
- `PUT /api/depenses/:id` - Update depense
- `DELETE /api/depenses/:id` - Delete depense

### Stocks
- `GET /api/stocks` - Get all stocks
- `GET /api/stocks/:id` - Get stock by ID
- `POST /api/stocks` - Create stock
- `PUT /api/stocks/:id` - Update stock
- `DELETE /api/stocks/:id` - Delete stock

## Roles and Permissions

- **Super Admin**: Full access, can manage all users
- **Admin**: Can manage repartiteurs and transporteurs, full CRUD on clients, commandes, stocks, view ventes and depenses
- **Repartiteur**: Can manage transporteurs, full CRUD on clients, commandes, stocks, view ventes and depenses
- **Transporteur**: Can view stocks, commandes, add ventes and depenses

## Technologies Used

- Node.js
- Express.js
- Prisma ORM
- MySQL
- JWT for authentication
- Bcrypt for password hashing
- Joi for validation
- Helmet for security
- Express Rate Limit for rate limiting