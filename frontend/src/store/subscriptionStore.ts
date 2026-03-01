import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Alert } from 'react-native';

const SUB_STATUS_KEY = 'peptrack_subscription_status';
const PRODUCT_ID = 'com.peptrack.monthly';

export type SubscriptionStatus = 'none' | 'active' | 'expired' | 'pending';

interface SubscriptionState {
  status: SubscriptionStatus;
  expiresAt: string | null;
  isLoaded: boolean;
  loadSubscriptionState: () => Promise<void>;
  purchaseSubscription: () => Promise<boolean>;
  restorePurchase: () => Promise<boolean>;
  setStatus: (status: SubscriptionStatus, expiresAt?: string) => Promise<void>;
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  status: 'none',
  expiresAt: null,
  isLoaded: false,

  loadSubscriptionState: async () => {
    try {
      const stored = await AsyncStorage.getItem(SUB_STATUS_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        // Check if subscription has expired
        if (data.expiresAt && new Date(data.expiresAt) < new Date()) {
          set({ status: 'expired', expiresAt: data.expiresAt, isLoaded: true });
        } else {
          set({ status: data.status || 'none', expiresAt: data.expiresAt || null, isLoaded: true });
        }
      } else {
        set({ isLoaded: true });
      }
    } catch {
      set({ isLoaded: true });
    }
  },

  purchaseSubscription: async () => {
    if (Platform.OS === 'web') {
      // On web, simulate subscription for development
      Alert.alert(
        'Apple Subscription',
        'In-App Purchases are only available on iOS devices. On a real device, this would open the Apple subscription flow for $3.99/month.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Simulate Subscribe',
            onPress: async () => {
              const expires = new Date();
              expires.setMonth(expires.getMonth() + 1);
              await get().setStatus('active', expires.toISOString());
            },
          },
        ]
      );
      return false;
    }

    // Native iOS: Use StoreKit via react-native-iap
    try {
      const RNIap = require('react-native-iap');
      await RNIap.initConnection();
      const products = await RNIap.getSubscriptions({ skus: [PRODUCT_ID] });

      if (products.length === 0) {
        Alert.alert('Error', 'Subscription product not found. Please try again later.');
        return false;
      }

      await RNIap.requestSubscription({ sku: PRODUCT_ID });
      // Purchase listener handles the actual confirmation
      return true;
    } catch (error: any) {
      if (error?.code !== 'E_USER_CANCELLED') {
        Alert.alert('Purchase Error', error?.message || 'Unable to process subscription.');
      }
      return false;
    }
  },

  restorePurchase: async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Restore', 'Purchase restore is only available on iOS devices.');
      return false;
    }

    try {
      const RNIap = require('react-native-iap');
      await RNIap.initConnection();
      const purchases = await RNIap.getAvailablePurchases();
      const sub = purchases.find((p: any) => p.productId === PRODUCT_ID);

      if (sub) {
        const expires = new Date();
        expires.setMonth(expires.getMonth() + 1);
        await get().setStatus('active', expires.toISOString());
        Alert.alert('Restored', 'Your subscription has been restored successfully.');
        return true;
      } else {
        Alert.alert('No Subscription', 'No active subscription found for this Apple ID.');
        return false;
      }
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Unable to restore purchase.');
      return false;
    }
  },

  setStatus: async (status: SubscriptionStatus, expiresAt?: string) => {
    const data = { status, expiresAt: expiresAt || null };
    await AsyncStorage.setItem(SUB_STATUS_KEY, JSON.stringify(data));
    set({ status, expiresAt: expiresAt || null });
  },
}));
