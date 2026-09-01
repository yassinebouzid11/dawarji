import React from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, shadow } from '../theme';

import { LoginScreen } from '../screens/LoginScreen';
import { SubscriptionBlockedScreen } from '../screens/SubscriptionBlockedScreen';
import { SubscriptionBanner } from '../ui/SubscriptionBanner';
import { CommandesScreen } from '../screens/CommandesScreen';
import { CommandeDetailScreen } from '../screens/CommandeDetailScreen';
import { StockScreen } from '../screens/StockScreen';
import { ClientsScreen } from '../screens/ClientsScreen';
import { DepensesScreen } from '../screens/DepensesScreen';
import { CreateDepenseScreen } from '../screens/CreateDepenseScreen';
import { VentesScreen } from '../screens/VentesScreen';
import { CreateVenteScreen } from '../screens/CreateVenteScreen';
import { VenteDetailScreen } from '../screens/VenteDetailScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ClientCreditScreen } from '../screens/ClientCreditScreen';

const RootStack  = createStackNavigator();
const Tabs       = createBottomTabNavigator();
const OrdersStk  = createStackNavigator();
const SalesStk   = createStackNavigator();
const ExpensesStk= createStackNavigator();
const ProfileStk = createStackNavigator();

const stackOptions = { headerShown: false } as const;

const OrdersStack = () => (
  <OrdersStk.Navigator screenOptions={stackOptions}>
    <OrdersStk.Screen name="OrdersList"     component={CommandesScreen} />
    <OrdersStk.Screen name="CommandeDetail" component={CommandeDetailScreen} />
  </OrdersStk.Navigator>
);

const SalesStack = () => (
  <SalesStk.Navigator screenOptions={stackOptions}>
    <SalesStk.Screen name="SalesList"    component={VentesScreen} />
    <SalesStk.Screen name="CreateVente"  component={CreateVenteScreen} />
    <SalesStk.Screen name="VenteDetail"  component={VenteDetailScreen} />
  </SalesStk.Navigator>
);

const ExpensesStack = () => (
  <ExpensesStk.Navigator screenOptions={stackOptions}>
    <ExpensesStk.Screen name="ExpensesList"   component={DepensesScreen} />
    <ExpensesStk.Screen name="CreateDepense"  component={CreateDepenseScreen} />
  </ExpensesStk.Navigator>
);

const ProfileStack = () => (
  <ProfileStk.Navigator screenOptions={stackOptions}>
    <ProfileStk.Screen name="ProfileMain"  component={ProfileScreen} />
    <ProfileStk.Screen name="Clients"      component={ClientsScreen} />
    <ProfileStk.Screen name="ClientCredit" component={ClientCreditScreen} />
  </ProfileStk.Navigator>
);

const TabNavigator = () => {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
  <Tabs.Navigator
    screenOptions={({ route }) => ({
      headerShown            : false,
      tabBarActiveTintColor  : colors.primary,
      tabBarInactiveTintColor: colors.slate400,
      tabBarLabelStyle       : { fontSize: 11, fontWeight: '600', marginTop: -2 },
      tabBarStyle            : {
        backgroundColor : colors.white,
        borderTopColor  : colors.slate100,
        borderTopWidth  : 1,
        paddingTop      : 6,
        paddingBottom   : Math.max(insets.bottom, 8),
        height          : 60 + insets.bottom,
        ...shadow.card,
      },
      tabBarIcon: ({ focused, color, size }) => {
        const map: Record<string, [string, string]> = {
          Orders   : ['list-circle', 'list-circle-outline'],
          Stock    : ['cube',        'cube-outline'],
          Sales    : ['cart',        'cart-outline'],
          Expenses : ['receipt',     'receipt-outline'],
          Profile  : ['person-circle', 'person-circle-outline'],
        };
        const [active, inactive] = map[route.name] ?? ['ellipse', 'ellipse-outline'];
        return <Ionicons name={(focused ? active : inactive) as any} size={size + 2} color={color} />;
      },
    })}
  >
    <Tabs.Screen name="Orders"   component={OrdersStack}   options={{ tabBarLabel: t('tabs.orders')   }} />
    <Tabs.Screen name="Stock"    component={StockScreen}   options={{ tabBarLabel: t('tabs.stock')    }} />
    <Tabs.Screen 
      name="Sales"    
      component={SalesStack}    
      options={{ 
        tabBarLabel: t('tabs.sales'),
        tabBarTestID: 'sales.tab',
        tabBarAccessibilityLabel: 'sales.tab',   
      }} />
    <Tabs.Screen 
      name="Expenses" 
      component={ExpensesStack} 
      options={{ 
        tabBarLabel: t('tabs.expenses'),
        tabBarTestID: 'expenses.tab',
        tabBarAccessibilityLabel: 'expenses.tab',
      }} />
    <Tabs.Screen
      name="Profile"
      component={ProfileStack}
      options={{
        tabBarLabel: t('tabs.profile'),
        tabBarTestID: 'profile.tab',
        tabBarAccessibilityLabel: 'profile.tab',
      }}
    />
  </Tabs.Navigator>
  );
};

// TabNavigator with the subscription banner pinned above it.
const MainWithBanner = () => (
  <View  style={{ flex: 1 }}>
    {/* <SubscriptionBanner /> */}
    <TabNavigator />
  </View>
);

export const RootNavigator = () => {
  const { isLoggedIn, loading } = useAuth();
  const { blocked, loading: subLoading } = useSubscription();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Pick which "main" screen to render once logged in:
  // - blocked (expired/cancelled/missing) → BlockedScreen
  // - otherwise → tabs + banner
  // While the first /subscription/me call is in flight, show the spinner so
  // we don't briefly flash the tabs to a blocked tenant.
  const MainComponent =
    isLoggedIn && subLoading && !blocked
      ? () => (<View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>)
      : blocked
        ? SubscriptionBlockedScreen
        : MainWithBanner;

  return (
    <NavigationContainer>
      <RootStack.Navigator screenOptions={stackOptions}>
        {isLoggedIn ? (
          <>
            <RootStack.Screen name="Main" component={MainComponent} />
            <RootStack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ presentation: 'modal' }}
            />
          </>
        ) : (
          <RootStack.Screen name="Login" component={LoginScreen} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
});
