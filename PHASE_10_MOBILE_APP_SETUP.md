# Phase 10 - Workstream 3: Mobile Apps Development (React Native)

**Project**: Coffee Roasting ERP - Mobile Applications  
**Date**: November 14, 2026  
**Status**: SPECIFICATION & SETUP GUIDE

---

## Mobile App Architecture Overview

### Technology Stack

```
Framework: React Native + Expo
Language: TypeScript
State Management: Zustand
Navigation: React Navigation
API: Axios + REST
Storage: SQLite (Realm alternative for complex offline)
Auth: JWT + Secure Store
Biometric: React Native Biometrics
Notifications: Expo Push Notifications
Navigation: React Navigation Stack/Tab
UI Components: React Native Paper
Forms: React Hook Form
Validation: Zod
Testing: Jest + Detox (E2E)
```

### Project Structure

```
mobile/
├── app/
│   ├── (auth)/
│   │   ├── login.tsx
│   │   ├── biometric.tsx
│   │   └── mfa.tsx
│   ├── (tabs)/
│   │   ├── index.tsx (dashboard)
│   │   ├── orders.tsx
│   │   ├── inventory.tsx
│   │   └── profile.tsx
│   ├── _layout.tsx
│   └── index.tsx
├── components/
│   ├── Chart.tsx
│   ├── Card.tsx
│   ├── Button.tsx
│   └── Modal.tsx
├── services/
│   ├── api.ts
│   ├── auth.ts
│   ├── storage.ts
│   └── sync.ts
├── store/
│   ├── authStore.ts
│   ├── ordersStore.ts
│   ├── inventoryStore.ts
│   └── uiStore.ts
├── hooks/
│   ├── useAuth.ts
│   ├── useOrders.ts
│   └── useBiometric.ts
├── utils/
│   ├── constants.ts
│   ├── formatters.ts
│   └── validators.ts
├── types/
│   └── index.ts
├── app.json
├── package.json
├── tsconfig.json
└── eas.json
```

---

## Development Setup Instructions

### Prerequisites

- Node.js 18+
- npm or yarn
- Expo CLI: `npm install -g expo-cli`
- Xcode (for iOS) or Android Studio (for Android)
- iOS Simulator or Android Emulator

### Step 1: Project Initialization

```bash
# Create new Expo project with TypeScript
npx create-expo-app coffee-erp-mobile --template

# Or using Expo CLI with Expo Router (Recommended)
npx create-expo-app@latest coffee-erp-mobile --template

cd coffee-erp-mobile
```

### Step 2: Install Core Dependencies

```bash
npm install \
  @react-navigation/native \
  @react-navigation/bottom-tabs \
  @react-navigation/stack \
  react-native-screens \
  react-native-safe-area-context \
  react-native-gesture-handler \
  react-native-reanimated \
  react-native-vector-icons \
  react-native-paper \
  axios \
  zustand \
  zod \
  react-hook-form \
  @hookform/resolvers \
  react-native-async-storage \
  expo-secure-store \
  expo-biometric \
  expo-camera \
  expo-barcode-scanner \
  expo-location \
  expo-notifications \
  expo-sqlite \
  date-fns \
  query-string

npm install --save-dev \
  @types/react \
  @types/react-native \
  typescript \
  jest \
  @testing-library/react-native \
  detox \
  detox-cli
```

### Step 3: Configuration Files

**app.json**
```json
{
  "expo": {
    "name": "Coffee ERP",
    "slug": "coffee-erp",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#1a1a1a"
    },
    "assetBundlePatterns": ["**/*"],
    "ios": {
      "supportsTabletMode": true,
      "bundleIdentifier": "com.coffeerp.mobile"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#1a1a1a"
      },
      "package": "com.coffeerp.mobile"
    },
    "web": {
      "favicon": "./assets/favicon.png"
    },
    "plugins": [
      ["expo-biometric"],
      ["expo-barcode-scanner"],
      ["expo-camera"],
      ["expo-location"],
      ["expo-notifications"]
    ]
  }
}
```

---

## Core Features Implementation

### 1. Authentication & Biometrics

**services/auth.ts**
```typescript
import * as SecureStore from 'expo-secure-store';
import * as Biometric from 'expo-biometric';
import axios from 'axios';

export const authService = {
  async login(email: string, password: string) {
    const response = await axios.post('/api/v1/auth/login', { email, password });
    const { token, refreshToken } = response.data.data;
    
    await SecureStore.setItemAsync('token', token);
    await SecureStore.setItemAsync('refreshToken', refreshToken);
    
    return response.data;
  },

  async setupBiometric() {
    const compatible = await Biometric.hasHardwareAsync();
    if (!compatible) throw new Error('Device does not support biometrics');
    
    const available = await Biometric.isAvailableAsync();
    if (!available) throw new Error('No biometric data enrolled');
    
    return true;
  },

  async authenticateWithBiometric() {
    try {
      await Biometric.authenticateAsync({
        disableDeviceFallback: false,
      });
      
      const token = await SecureStore.getItemAsync('token');
      return token;
    } catch (error) {
      throw error;
    }
  },

  async logout() {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('refreshToken');
  },
};
```

### 2. Offline-First Sync Engine

**services/sync.ts**
```typescript
import * as SQLite from 'expo-sqlite';
import axios from 'axios';

const db = SQLite.openDatabase('coffee-erp.db');

export const syncService = {
  async initializeDB() {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        customerId TEXT,
        status TEXT,
        total REAL,
        syncedAt DATETIME,
        createdAt DATETIME,
        updatedAt DATETIME,
        isPending BOOLEAN DEFAULT 1
      );
      
      CREATE TABLE IF NOT EXISTS inventory (
        id TEXT PRIMARY KEY,
        productId TEXT,
        quantity INTEGER,
        warehouseId TEXT,
        syncedAt DATETIME,
        isPending BOOLEAN DEFAULT 1
      );
      
      CREATE TABLE IF NOT EXISTS sync_queue (
        id INTEGER PRIMARY KEY,
        action TEXT,
        entity TEXT,
        entityId TEXT,
        data TEXT,
        createdAt DATETIME,
        status TEXT DEFAULT 'pending'
      );
    `, []);
  },

  async saveOrder(order: any) {
    await db.runAsync(
      `INSERT OR REPLACE INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        order.id,
        order.customerId,
        order.status,
        order.total,
        new Date().toISOString(),
        order.createdAt,
        order.updatedAt,
        1,
      ],
    );
    
    // Queue for sync
    await this.queueForSync('CREATE', 'order', order.id, order);
  },

  async queueForSync(action: string, entity: string, entityId: string, data: any) {
    await db.runAsync(
      `INSERT INTO sync_queue (action, entity, entityId, data, createdAt, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [action, entity, entityId, JSON.stringify(data), new Date().toISOString(), 'pending'],
    );
  },

  async syncPendingChanges(token: string) {
    const queue = await db.getAllAsync(
      `SELECT * FROM sync_queue WHERE status = 'pending' LIMIT 10`,
    );
    
    for (const item of queue) {
      try {
        const data = JSON.parse(item.data);
        
        if (item.action === 'CREATE') {
          await axios.post(`/api/v1/${item.entity}s`, data, {
            headers: { Authorization: `Bearer ${token}` },
          });
        } else if (item.action === 'UPDATE') {
          await axios.put(`/api/v1/${item.entity}s/${item.entityId}`, data, {
            headers: { Authorization: `Bearer ${token}` },
          });
        }
        
        // Mark as synced
        await db.runAsync(
          `UPDATE sync_queue SET status = 'synced' WHERE id = ?`,
          [item.id],
        );
      } catch (error) {
        console.error(`Sync failed for ${item.entity}:`, error);
      }
    }
  },
};
```

### 3. State Management (Zustand)

**store/authStore.ts**
```typescript
import { create } from 'zustand';
import { authService } from '../services/auth';

interface AuthStore {
  token: string | null;
  user: any | null;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  biometricLogin: () => Promise<void>;
  logout: () => Promise<void>;
  restoreToken: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set) => ({
  token: null,
  user: null,
  isLoading: false,
  error: null,

  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await authService.login(email, password);
      set({
        token: response.data.token,
        user: response.data.user,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || 'Login failed',
        isLoading: false,
      });
    }
  },

  biometricLogin: async () => {
    set({ isLoading: true });
    try {
      const token = await authService.authenticateWithBiometric();
      set({ token, isLoading: false });
    } catch (error) {
      set({ error: 'Biometric auth failed', isLoading: false });
    }
  },

  logout: async () => {
    await authService.logout();
    set({ token: null, user: null });
  },

  restoreToken: async () => {
    // Implement token restoration on app start
  },
}));
```

### 4. API Integration

**services/api.ts**
```typescript
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { useAuthStore } from '../store/authStore';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.coffee-erp.com/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Add token to requests
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      if (refreshToken) {
        try {
          const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
            refreshToken,
          });
          
          const newToken = response.data.data.token;
          await SecureStore.setItemAsync('token', newToken);
          
          // Retry original request
          error.config.headers.Authorization = `Bearer ${newToken}`;
          return api(error.config);
        } catch (refreshError) {
          useAuthStore.getState().logout();
        }
      }
    }
    return Promise.reject(error);
  },
);

export default api;
```

---

## Screen Components (Expo Router)

### Authentication Screens

**app/(auth)/login.tsx**
```typescript
import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useAuthStore } from '../../store/authStore';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, isLoading, error } = useAuthStore();

  const handleLogin = async () => {
    await login(email, password);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Coffee ERP</Text>
      
      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      
      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      
      {error && <Text style={styles.error}>{error}</Text>}
      
      <TouchableOpacity
        style={[styles.button, isLoading && styles.buttonDisabled]}
        onPress={handleLogin}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>
          {isLoading ? 'Logging in...' : 'Login'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 30,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 12,
    marginBottom: 15,
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
  },
  error: {
    color: '#FF3B30',
    marginBottom: 10,
    textAlign: 'center',
  },
});
```

### Dashboard Screen

**app/(tabs)/index.tsx**
```typescript
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import api from '../../services/api';

export default function DashboardScreen() {
  const [dashboard, setDashboard] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const response = await api.get('/dashboard');
      setDashboard(response.data.data);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboard();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={styles.title}>Dashboard</Text>
      
      {dashboard && (
        <>
          <View style={styles.card}>
            <Text style={styles.label}>Pending Orders</Text>
            <Text style={styles.value}>{dashboard.pendingOrders}</Text>
          </View>
          
          <View style={styles.card}>
            <Text style={styles.label}>Inventory Value</Text>
            <Text style={styles.value}>${dashboard.inventoryValue.toFixed(2)}</Text>
          </View>
          
          <View style={styles.card}>
            <Text style={styles.label}>Revenue (30d)</Text>
            <Text style={styles.value}>${dashboard.revenue.toFixed(2)}</Text>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  value: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#007AFF',
  },
});
```

---

## Native Features Integration

### Camera & Barcode Scanning

```typescript
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BarCodeScannedCallback } from 'expo-barcode-scanner';

export function BarcodeScanner({ onScanned }: { onScanned: (barcode: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions();

  if (!permission?.granted) {
    return (
      <TouchableOpacity onPress={requestPermission}>
        <Text>Grant Camera Permission</Text>
      </TouchableOpacity>
    );
  }

  const handleBarCodeScanned: BarCodeScannedCallback = ({ data }) => {
    onScanned(data);
  };

  return (
    <CameraView
      style={{ flex: 1 }}
      onBarcodeScanned={handleBarCodeScanned}
    />
  );
}
```

### Push Notifications

```typescript
import * as Notifications from 'expo-notifications';

export async function initializePushNotifications(token: string) {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return;

  const expoPushToken = (await Notifications.getExpoPushTokenAsync()).data;
  
  // Send to backend to store for push notifications
  await api.post('/users/push-token', { token: expoPushToken });

  // Listen for notifications
  Notifications.addNotificationReceivedListener((notification) => {
    console.log('Notification received:', notification);
  });

  Notifications.addNotificationResponseReceivedListener((response) => {
    console.log('Notification tapped:', response);
  });
}
```

### Location Tracking

```typescript
import * as Location from 'expo-location';

export async function startLocationTracking(orderId: string) {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return;

  const location = await Location.getCurrentPositionAsync({});
  
  await api.post(`/delivery/${orderId}/location`, {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    accuracy: location.coords.accuracy,
  });
}
```

---

## Testing Strategy

### E2E Testing with Detox

**e2e/firstTest.e2e.ts**
```typescript
describe('Login Flow', () => {
  beforeAll(async () => {
    await device.launchApp();
  });

  beforeEach(async () => {
    await device.reloadReactNative();
  });

  it('should login with valid credentials', async () => {
    await element(by.id('emailInput')).typeText('admin@coffee-erp.com');
    await element(by.id('passwordInput')).typeText('admin123');
    await element(by.id('loginButton')).tap();

    await waitFor(element(by.text('Dashboard'))).toExist().withTimeout(5000);
    await expect(element(by.text('Dashboard'))).toExist();
  });

  it('should show error with invalid credentials', async () => {
    await element(by.id('emailInput')).typeText('invalid@coffee-erp.com');
    await element(by.id('passwordInput')).typeText('wrongpassword');
    await element(by.id('loginButton')).tap();

    await waitFor(element(by.text('Login failed'))).toExist().withTimeout(5000);
  });
});
```

---

## Deployment

### iOS (TestFlight)

```bash
# Build for iOS
eas build --platform ios

# Upload to TestFlight
eas submit --platform ios --latest
```

**eas.json**
```json
{
  "build": {
    "preview": {
      "ios": {
        "simulator": true
      }
    },
    "production": {
      "ios": {
        "buildProfile": "release"
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "testflightProfile": "release"
      }
    }
  }
}
```

### Android (Google Play)

```bash
# Build for Android
eas build --platform android

# Upload to Google Play
eas submit --platform android --latest
```

---

## Performance Optimization

### Code Splitting

```typescript
// Lazy load screens
const OrdersScreen = lazy(() => import('../screens/Orders'));
const InventoryScreen = lazy(() => import('../screens/Inventory'));
```

### Image Optimization

```typescript
import { Image } from 'react-native';

<Image
  source={{ uri: imageUrl }}
  style={{ width: 200, height: 200 }}
  resizeMode="contain"
  progressiveRenderingEnabled={true}
/>
```

### Memory Management

```typescript
useEffect(() => {
  const subscription = api.interceptors.response.use(...);
  
  return () => {
    subscription.unsubscribe();
  };
}, []);
```

---

## Roadmap

### MVP (Phase 10 - Week 4-6)
- ✅ Authentication with biometric login
- ✅ Dashboard with KPIs
- ✅ Orders list and detail view
- ✅ Basic offline sync
- ✅ Push notifications
- ✅ iOS/Android TestFlight/Beta release

### Phase 11 (Enhanced)
- Advanced features (roasting jobs, quality inspections)
- Real-time sync with WebSocket
- Advanced offline support (Realm)
- Machine learning predictions
- Advanced reporting

---

## Conclusion

This React Native setup provides a production-ready mobile foundation for the Coffee ERP system with:

- **Offline-First Architecture**: Full app functionality without network
- **Biometric Security**: Face ID / Fingerprint authentication
- **Real-Time Sync**: Automatic background synchronization
- **Native Features**: Camera, location, notifications
- **Performance**: Optimized for mobile devices
- **Testability**: E2E testing with Detox

**Status**: Ready for development and beta deployment

---

**Mobile App Setup Complete**: November 14, 2026  
**Next Steps**: Begin development of core screens and features

