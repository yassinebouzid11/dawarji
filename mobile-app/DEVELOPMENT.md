# Dawarji Transporteur Mobile App - Setup & Development Guide

## 📱 Project Overview

This is a React Native mobile application built with Expo for transporteurs (drivers/transporters) in the Dawarji ERP system. The app provides a complete interface for managing orders, inventory, clients, expenses, and direct sales.

## 🎯 Menu Items

The app features a bottom tab navigation with the following sections:

1. **Orders (Commandes)** - View and manage assigned transportation orders
   - List all orders with status (pending, in_progress, completed, cancelled)
   - Update order status
   - View order details (client, amount, date)
   - Create new orders

2. **Stock** - Manage product inventory
   - View all products with stock levels
   - Real-time low stock alerts (color-coded badges)
   - Search products
   - Update stock quantities
   - View product details and pricing

3. **Clients** - Client database management
   - Search and filter clients
   - View client information (email, phone, address)
   - Create new clients
   - Edit client details
   - Delete clients

4. **Expenses (Dépenses)** - Track transportation expenses
   - Log new expenses with descriptions
   - Track location of expenses
   - View expense history
   - Edit and delete expenses
   - Expense categorization

5. **Direct Sales (Ventes)** - Create and manage direct sales
   - View sales history
   - Create new sales transactions
   - Link sales to orders
   - Display total revenue summary
   - Track sales by date

6. **Profile** - User account management
   - View user information (name, email, role)
   - Display company assignment
   - Member since date
   - Logout functionality

## 🚀 Getting Started

### Prerequisites

```bash
# Required versions
- Node.js 18 or higher
- npm 9 or higher
- Expo CLI 50+

# Installation
npm install -g expo-cli
```

### Installation Steps

```bash
# 1. Navigate to the mobile-app directory
cd mobile-app

# 2. Install dependencies
npm install

# 3. Create .env file
cp .env.example .env

# 4. Update .env with your backend API URL
API_BASE_URL=http://localhost:5000/api
```

### Running the App

```bash
# Start Expo development server
npm start

# Run on Android emulator/device
npm run android

# Run on iOS simulator/device
npm run ios

# Run on web (development preview)
npm run web
```

## 📁 Project Structure

```
mobile-app/
├── src/
│   ├── screens/                      # Screen components
│   │   ├── CommandesScreen.tsx       # Orders management
│   │   ├── StockScreen.tsx           # Inventory management
│   │   ├── ClientsScreen.tsx         # Client management
│   │   ├── DepensesScreen.tsx        # Expense tracking
│   │   ├── VentesScreen.tsx          # Direct sales
│   │   ├── ProfileScreen.tsx         # User profile
│   │   ├── LoginScreen.tsx           # Authentication
│   │   └── RegisterScreen.tsx        # User registration
│   ├── navigation/
│   │   └── RootNavigator.tsx         # Navigation setup (tabs + stacks)
│   ├── contexts/
│   │   ├── AuthContext.tsx           # Authentication state
│   │   └── ToastContext.tsx          # Toast notifications
│   ├── services/
│   │   └── api.ts                    # API client with Axios
│   ├── components/
│   │   ├── ToastNotification.tsx     # Toast display
│   │   └── CustomModal.tsx           # Modal dialogs
│   ├── hooks/
│   │   └── useAsync.ts               # Custom async hook
│   ├── types.ts                      # TypeScript definitions
│   └── App.tsx                       # Main app component
├── index.js                          # Entry point for Expo
├── app.json                          # Expo configuration
├── babel.config.js                   # Babel configuration
├── tsconfig.json                     # TypeScript configuration
├── package.json                      # Dependencies
├── .env                              # Environment variables
├── .env.example                      # Environment template
├── .gitignore                        # Git ignore rules
└── README.md                         # Documentation
```

## 🔧 Configuration

### Environment Variables

Create `.env` file in project root:

```env
# Backend API URL
API_BASE_URL=http://localhost:5000/api

# For Android emulator (if using local machine):
API_BASE_URL=http://10.0.2.2:5000/api

# For physical device (replace with your machine IP):
API_BASE_URL=http://192.168.x.x:5000/api
```

### app.json Configuration

Modify `app.json` for your app name, package, and bundle IDs:

```json
{
  "expo": {
    "name": "Dawarji Transporteur",
    "slug": "dawarji-transporteur",
    "ios": {
      "bundleIdentifier": "com.dawarji.transporteur"
    },
    "android": {
      "package": "com.dawarji.transporteur"
    }
  }
}
```

## 🔐 Authentication Flow

1. **Login Screen**
   - User enters email and password
   - API validates credentials
   - JWT token returned and stored in AsyncStorage
   - User automatically logged in

2. **Registration Screen**
   - New user creates account
   - Name, email, and password required
   - Password confirmation validated
   - Account created on backend
   - User automatically logged in

3. **Token Management**
   - Token stored in AsyncStorage
   - Automatically injected in API requests
   - Auto-logout on 401 responses
   - Token restored on app restart

## 📱 Screen Details

### Orders (Commandes)
- **List View**: Shows all orders with key info
- **Actions**: 
  - Update status (pending → in_progress → completed)
  - View details
  - Create new order
- **Features**: Pull-to-refresh, search

### Stock
- **Display**: Product cards with inventory levels
- **Stock Indicators**:
  - Green (> 15): Normal stock
  - Orange (5-15): Low stock
  - Red (< 5): Critical stock
- **Actions**: Edit stock, view details, add products

### Clients
- **List**: Client names, emails, phones, addresses
- **Actions**: Edit, delete, create new client
- **Features**: Search, filtering

### Expenses
- **Fields**: Description, location, amount, date
- **Actions**: Add, edit, delete expenses
- **Display**: List with amount and date

### Direct Sales
- **Summary**: Total revenue card at top
- **List**: Sales with linked orders
- **Actions**: Create new sale, view details

### Profile
- **Information**: User name, email, role, company
- **Actions**: Logout
- **Display**: Avatar, member date

## 🎨 Design System

### Colors

```javascript
Primary Colors:
- Primary Blue: #3498db
- Success Green: #27ae60
- Danger Red: #e74c3c
- Warning Orange: #f39c12
- Dark: #2c3e50
- Light Gray: #ecf0f1
- Background: #f5f5f5
- Accent Blue: #2c3e50
```

### Typography

```javascript
- Headings: Bold, 20-24px, Dark color
- Body: Regular, 14px, Gray color
- Labels: Semi-bold, 12px, Gray color
- Buttons: Bold, 16px, White on colored background
```

### Spacing

```javascript
- Default padding: 16px
- Card spacing: 12px
- Element gap: 8px
- Section spacing: 20px
```

## 🔗 API Integration

All API calls are handled through `src/services/api.ts`:

```typescript
// Import the service
import { apiService } from '../services/api';

// Use in components
const data = await apiService.getCommandes(page, pageSize);
const commande = await apiService.getCommandeById(id);
await apiService.updateCommandeStatus(id, 'completed');
```

### Available Methods

**Authentication:**
- `login(email, password)`
- `register(name, email, password)`

**Orders:**
- `getCommandes(page, pageSize)`
- `getCommandeById(id)`
- `createCommande(data)`
- `updateCommande(id, data)`
- `updateCommandeStatus(id, status)`

**Clients:**
- `getClients(page, pageSize, search)`
- `getClientById(id)`
- `createClient(data)`
- `updateClient(id, data)`
- `deleteClient(id)`

**Products:**
- `getProduits(page, pageSize, search)`
- `getProduitById(id)`
- `createProduit(data)`
- `updateProduit(id, data)`
- `deleteProduit(id)`

**Expenses:**
- `getDepenses(page, pageSize)`
- `getDepenseById(id)`
- `createDepense(data)`
- `updateDepense(id, data)`
- `deleteDepense(id)`

**Sales:**
- `getVentes(page, pageSize)`
- `createVente(commandeId, totalAmount)`

## 🛠️ Development Workflow

### Adding New Screens

1. Create screen component in `src/screens/ScreenName.tsx`:
```typescript
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export const ScreenName: React.FC<any> = ({ navigation }) => {
  return <View style={styles.container}><Text>Screen</Text></View>;
};

const styles = StyleSheet.create({
  container: { flex: 1 }
});
```

2. Add to navigation in `src/navigation/RootNavigator.tsx`

3. Add tab icon in `Tab.Screen` options

### Using Context Hooks

```typescript
// Authentication
import { useAuth } from '../contexts/AuthContext';
const { user, login, logout, isLoggedIn } = useAuth();

// Toasts
import { useToast } from '../contexts/ToastContext';
const { addToast } = useToast();
addToast('Success message', 'success');
```

### API Calls in Screens

```typescript
import { apiService } from '../services/api';

const loadData = async () => {
  try {
    setLoading(true);
    const data = await apiService.getCommandes();
    setCommandes(data.data);
  } catch (error) {
    addToast('Error loading data', 'error');
  } finally {
    setLoading(false);
  }
};
```

## 📦 Dependencies

### Core
- react-native: Native mobile framework
- expo: Development and deployment platform
- react: UI library

### Navigation
- @react-navigation/native: Navigation core
- @react-navigation/bottom-tabs: Tab navigation
- @react-navigation/stack: Stack navigation
- react-native-screens: Native navigation components
- react-native-gesture-handler: Gesture support

### HTTP & Storage
- axios: HTTP client
- @react-native-async-storage/async-storage: Local storage

### UI
- react-native-vector-icons: Icon library (Ionicons)
- expo-status-bar: Status bar component

## 🐛 Troubleshooting

### Cannot connect to API
- Check backend is running on specified port
- Update API_BASE_URL in .env
- On Android emulator use `10.0.2.2` instead of `localhost`
- On physical device use machine IP address

### Package installation issues
```bash
# Clear cache and reinstall
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

### Metro bundler issues
```bash
# Reset Expo cache
npm start --reset-cache
```

### TypeScript errors
- Ensure all types are defined in `types.ts`
- Use strict mode in `tsconfig.json`
- Run `npm start` to catch errors

## 🚢 Building for Production

### Android
```bash
# Create AAB for Google Play
eas build --platform android --non-interactive

# Or using Expo
npm run eject  # Only if needed
```

### iOS
```bash
# Create IPA for App Store
eas build --platform ios --non-interactive
```

## 📚 Additional Resources

- [Expo Documentation](https://docs.expo.dev/)
- [React Native Docs](https://reactnative.dev/)
- [React Navigation](https://reactnavigation.org/)
- [Axios Documentation](https://axios-http.com/)
- [TypeScript](https://www.typescriptlang.org/)

## 📞 Support

For issues or questions:
1. Check existing error messages
2. Review API response logs
3. Verify backend connection
4. Check AsyncStorage for token issues

---

**Version**: 1.0.0
**Last Updated**: May 2026
**Status**: Development Phase ✅
