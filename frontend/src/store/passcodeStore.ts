import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const PASSCODE_KEY = 'peptrack_passcode';
const PASSCODE_ENABLED_KEY = 'peptrack_passcode_enabled';

async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

interface PasscodeState {
  isEnabled: boolean;
  isLocked: boolean;
  isLoaded: boolean;
  loadPasscodeState: () => Promise<void>;
  enablePasscode: (pin: string) => Promise<void>;
  disablePasscode: () => Promise<void>;
  verifyPasscode: (pin: string) => Promise<boolean>;
  lock: () => void;
  unlock: () => void;
}

export const usePasscodeStore = create<PasscodeState>((set, get) => ({
  isEnabled: false,
  isLocked: false,
  isLoaded: false,

  loadPasscodeState: async () => {
    const enabled = await AsyncStorage.getItem(PASSCODE_ENABLED_KEY);
    const isEnabled = enabled === 'true';
    set({ isEnabled, isLocked: isEnabled, isLoaded: true });
  },

  enablePasscode: async (pin: string) => {
    await secureSet(PASSCODE_KEY, pin);
    await AsyncStorage.setItem(PASSCODE_ENABLED_KEY, 'true');
    set({ isEnabled: true, isLocked: false });
  },

  disablePasscode: async () => {
    await secureDelete(PASSCODE_KEY);
    await AsyncStorage.setItem(PASSCODE_ENABLED_KEY, 'false');
    set({ isEnabled: false, isLocked: false });
  },

  verifyPasscode: async (pin: string) => {
    const stored = await secureGet(PASSCODE_KEY);
    return stored === pin;
  },

  lock: () => {
    if (get().isEnabled) {
      set({ isLocked: true });
    }
  },

  unlock: () => {
    set({ isLocked: false });
  },
}));
