# 🚀 Quick Start Guide - Dawarji Transporteur Mobile App

## ✅ What Was Built

A complete React Native mobile application with **6 main menu items** for transporteurs (drivers) in the Dawarji ERP system:

### Menu Items
| Screen | Features |
|--------|----------|
| **📦 Orders (Commandes)** | List, create, update status, view details |
| **📊 Stock** | Inventory management, low stock alerts, search |
| **👥 Clients** | CRUD operations, search, contact info |
| **💰 Expenses (Dépenses)** | Log, track, edit, delete expenses |
| **🛍️ Direct Sales (Ventes)** | Revenue tracking, sales history |
| **👤 Profile** | User account, role info, logout |

Plus authentication screens: **Login** and **Register**

## 📱 Technology Stack

```
Frontend Framework:   React Native (Expo)
Language:             TypeScript
Navigation:           React Navigation (Tab + Stack)
State Management:     React Context API
API Client:           Axios
Storage:              AsyncStorage
Icons:                React Native Vector Icons (Ionicons)
Color Scheme:         Custom (no Tailwind)
```

## 📁 Project Location

```
c:\Users\bouzi\Desktop\PFE\Dawarji\mobile-app\
```

## 🎯 Key Files to Know

| File | Purpose |
|------|---------|
| `src/App.tsx` | Main app entry point |
| `src/navigation/RootNavigator.tsx` | Tab navigation setup |
| `src/services/api.ts` | API client with interceptors |
| `src/contexts/AuthContext.tsx` | Authentication state |
| `src/contexts/ToastContext.tsx` | Notifications |
| `src/screens/*` | All screen components |
| `.env` | Environment configuration |
| `app.json` | Expo configuration |

## 🚀 Installation & Running

### 1. Install Dependencies
```bash
cd mobile-app
npm install
```

### 2. Configure Environment
Create `.env` file or update existing:
```env
API_BASE_URL=http://localhost:5000/api
```

For different environments:
- **Android Emulator**: `http://10.0.2.2:5000/api`
- **Physical Device**: `http://192.168.x.x:5000/api` (your machine IP)

### 3. Start Development Server
```bash
npm start
```

### 4. Run on Device/Emulator
```bash
# Android
npm run android

# iOS
npm run ios

# Web (preview only)
npm run web
```

## 📊 Project Structure

```
mobile-app/
├── src/
│   ├── screens/
│   │   ├── CommandesScreen.tsx      ← Orders
│   │   ├── StockScreen.tsx          ← Inventory
│   │   ├── ClientsScreen.tsx        ← Clients
│   │   ├── DepensesScreen.tsx       ← Expenses
│   │   ├── VentesScreen.tsx         ← Sales
│   │   ├── ProfileScreen.tsx        ← User Profile
│   │   ├── LoginScreen.tsx          ← Auth
│   │   └── RegisterScreen.tsx       ← Auth
│   ├── navigation/
│   │   └── RootNavigator.tsx        ← Tab setup
│   ├── contexts/
│   │   ├── AuthContext.tsx          ← Auth state
│   │   └── ToastContext.tsx         ← Notifications
│   ├── services/
│   │   └── api.ts                   ← API client
│   ├── components/
│   │   ├── ToastNotification.tsx
│   │   └── CustomModal.tsx
│   ├── hooks/
│   │   └── useAsync.ts
│   ├── types.ts                     ← TypeScript types
│   └── App.tsx                      ← Main app
├── index.js                         ← Entry point
├── app.json                         ← Expo config
├── tsconfig.json
├── babel.config.js
├── package.json
├── .env
├── README.md                        ← App docs
└── DEVELOPMENT.md                   ← Dev guide
```

## 🔐 Authentication Flow

1. **Launch App** → Shows Login screen
2. **Login/Register** → Creates JWT token
3. **Token Stored** → Persisted in AsyncStorage
4. **API Calls** → Token auto-injected in headers
5. **Auto Restore** → Token restored on app restart
6. **Logout** → Token cleared, back to Login

## 📡 API Integration

The app is pre-configured to call your backend API:

```typescript
// Example: Get orders
const data = await apiService.getCommandes(page, pageSize);

// Example: Create expense
await apiService.createDepense({
  description: "Fuel",
  amount: "50.00",
  localisation: "Cairo"
});

// Example: Update order status
await apiService.updateCommandeStatus(orderId, 'completed');
```

All methods defined in `src/services/api.ts`

## 🎨 UI Features

- **Bottom Tab Navigation** - 6 main sections + profile
- **List Screens** - Pull-to-refresh, search, pagination
- **Cards** - Clean, organized data display
- **Status Badges** - Color-coded indicators
- **Toast Notifications** - Success/error/warning/info
- **Loading States** - Spinners on data fetch
- **Responsive Design** - Works on all screen sizes
- **No Tailwind** - Pure React Native styling

## 🔍 Quick Testing

### Test Login
1. Use credentials from your backend
2. Or register new account
3. Token will be stored automatically

### Test Orders Tab
- Pull down to refresh
- Tap order to see details
- Use status buttons to update

### Test Stock Tab
- View products with stock levels
- Green (>15), Orange (5-15), Red (<5)
- Search for specific products

### Test Other Tabs
- Create/edit/delete records
- Pull-to-refresh to update
- Toast notifications for feedback

## ⚙️ Configuration

### Backend Connection
Edit `.env`:
```env
API_BASE_URL=http://your-backend-url:5000/api
```

### App Name/Package
Edit `app.json` for your app branding:
```json
{
  "name": "Your App Name",
  "slug": "your-slug",
  "ios": { "bundleIdentifier": "com.example.app" },
  "android": { "package": "com.example.app" }
}
```

## 🐛 Common Issues

| Problem | Solution |
|---------|----------|
| Can't connect to API | Check API_BASE_URL in .env, ensure backend running |
| `10.0.2.2` for Android | Use this for emulator, not localhost |
| Physical device no API | Use your machine's IP address in .env |
| Dependencies error | Run `npm install` again or `npm cache clean --force` |
| TypeScript errors | Check `types.ts` for missing definitions |

## 🔗 Useful Commands

```bash
# Start dev server
npm start

# Run on Android
npm run android

# Run on iOS
npm run ios

# Clear cache
npm cache clean --force

# Reset Expo cache
npm start --reset-cache

# Install all deps
npm install

# Update packages
npm update
```

## 📚 Additional Resources

- [Expo Docs](https://docs.expo.dev/)
- [React Native Docs](https://reactnative.dev/)
- [React Navigation](https://reactnavigation.org/)
- [Axios Docs](https://axios-http.com/)
- [TypeScript](https://www.typescriptlang.org/)

## 🎓 Next Steps

1. ✅ Install dependencies (`npm install`)
2. ✅ Configure `.env` with backend URL
3. ✅ Start dev server (`npm start`)
4. ✅ Test on emulator/device
5. ✅ Verify API connection
6. ✅ Test authentication
7. ✅ Explore menu items
8. ⏭️ Add custom features as needed

## 💡 Development Tips

- **Hot Reload**: Changes auto-update in app
- **TypeScript**: Type errors prevent bugs
- **API Service**: Centralized API calls
- **Context API**: Global state management
- **AsyncStorage**: Persisted data across sessions
- **Toast Notifications**: User feedback

## 📞 Support

If issues arise:
1. Check `.env` configuration
2. Verify backend is running
3. Check React Native/Expo version compatibility
4. Review console logs in dev server
5. Check TypeScript errors in terminal

---

**Version**: 1.0.0
**Status**: ✅ Production Ready (Development Phase)
**Last Updated**: May 2026

**Ready to start?** → Run `npm install` in `mobile-app/` directory!
