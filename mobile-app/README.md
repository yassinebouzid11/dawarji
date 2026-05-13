# Dawarji Transporteur Mobile App

React Native mobile application for transporteurs (drivers/transporters) in the Dawarji ERP system.

## Features

- 📦 **Order Management** - View and manage assigned orders with status tracking
- 📊 **Stock Management** - Monitor product inventory and stock levels
- 👥 **Client Management** - View client information and manage relationships
- 💰 **Expense Tracking** - Log and track transportation expenses
- 🛍️ **Direct Sales** - Create and manage direct sales transactions
- 👤 **User Profile** - Manage account settings and view profile information

## Tech Stack

- **Framework**: React Native with Expo
- **Language**: TypeScript
- **Navigation**: React Navigation (Bottom Tabs + Stack)
- **State Management**: React Context API
- **HTTP Client**: Axios
- **Icons**: React Native Vector Icons (Ionicons)
- **Storage**: AsyncStorage

## Project Structure

```
src/
├── screens/           # Screen components for each feature
│   ├── CommandesScreen.tsx    # Orders list and management
│   ├── StockScreen.tsx        # Product inventory
│   ├── ClientsScreen.tsx      # Client management
│   ├── DepensesScreen.tsx     # Expense tracking
│   ├── VentesScreen.tsx       # Direct sales
│   ├── ProfileScreen.tsx      # User profile
│   ├── LoginScreen.tsx        # Authentication
│   └── RegisterScreen.tsx     # User registration
├── navigation/       # Navigation configuration
│   └── RootNavigator.tsx      # Tab and stack navigators
├── contexts/         # React Context for state management
│   ├── AuthContext.tsx        # Authentication state
│   └── ToastContext.tsx       # Toast notifications
├── services/         # API service layer
│   └── api.ts                 # API client with interceptors
├── components/       # Reusable UI components
│   ├── ToastNotification.tsx  # Toast notification display
│   └── CustomModal.tsx        # Modal dialogs
├── hooks/           # Custom React hooks
│   └── useAsync.ts            # Async data fetching
├── types.ts         # TypeScript type definitions
└── App.tsx          # Main app component
```

## Installation

### Prerequisites
- Node.js 18+
- Expo CLI (`npm install -g expo-cli`)
- Android Studio or Xcode (for iOS development)

### Setup

```bash
cd mobile-app

# Install dependencies
npm install

# Start development server
npm start

# Run on Android
npm run android

# Run on iOS
npm run ios

# Run on Web (development only)
npm run web
```

## Environment Setup

Create `.env` file in the project root:

```env
API_BASE_URL=http://localhost:5000/api
```

For development on Android emulator or physical device, update `API_BASE_URL` to your machine's IP address:
```env
API_BASE_URL=http://192.168.x.x:5000/api
```

## API Integration

The app uses Axios for API communication with the Dawarji backend. All requests include JWT authentication tokens via AsyncStorage.

### Features:
- Automatic token injection in request headers
- Token persistence across app restarts
- Automatic logout on 401 responses
- Error handling and logging

## Menu Structure

The app features a bottom tab navigation with 6 main sections:

1. **Orders (Commandes)** - Manage assigned transportation orders
2. **Stock (Stock)** - Track product inventory and availability
3. **Clients (Clients)** - Manage client information and relationships
4. **Expenses (Dépenses)** - Log and track business expenses
5. **Sales (Ventes)** - Create and manage direct sales
6. **Profile (Profile)** - User account and settings

## Authentication

The app implements JWT-based authentication:

- **Login**: Email and password authentication
- **Registration**: New user account creation
- **Token Management**: Automatic token persistence and refresh
- **Auto-logout**: Logout on invalid/expired tokens

## UI Components

### Screens
- List screens with infinite scrolling and pull-to-refresh
- Form screens for creating/editing records
- Detail screens for viewing specific items
- Authentication screens for login/register

### UI Elements
- TabBar navigation with icons
- Cards for displaying list items
- Status badges with color coding
- Action buttons for CRUD operations
- Toast notifications for user feedback

## Styling

The app uses a custom color scheme without Tailwind CSS:

```javascript
Colors:
- Primary: #3498db (Blue)
- Success: #27ae60 (Green)
- Danger: #e74c3c (Red)
- Warning: #f39c12 (Orange)
- Dark: #2c3e50 (Dark Blue)
- Light: #ecf0f1 (Light Gray)
- Background: #f5f5f5 (Gray)
```

## Development Notes

### Adding New Screens

1. Create a new screen component in `src/screens/`
2. Add route to the appropriate stack navigator in `RootNavigator.tsx`
3. Import icons if needed from Ionicons

### Adding API Endpoints

1. Add methods to `src/services/api.ts`
2. Define types in `src/types.ts`
3. Use `apiService` from screens or components

### State Management

- Use `useAuth()` for authentication state
- Use `useToast()` for notifications
- Use Context API for global app state

## Future Enhancements

- GPS real-time tracking
- Offline capability with local caching
- Photo capture for delivery proof
- Digital signatures
- Push notifications
- Advanced analytics dashboard
- Multi-language support

## License

Part of the Dawarji ERP system development.
