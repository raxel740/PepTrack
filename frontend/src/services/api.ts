import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token storage helpers
const getToken = async (): Promise<string | null> => {
  if (Platform.OS === 'web') {
    return await AsyncStorage.getItem('auth_token');
  }
  return await SecureStore.getItemAsync('auth_token');
};

const setToken = async (token: string): Promise<void> => {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem('auth_token', token);
  } else {
    await SecureStore.setItemAsync('auth_token', token);
  }
};

const removeToken = async (): Promise<void> => {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem('auth_token');
  } else {
    await SecureStore.deleteItemAsync('auth_token');
  }
};

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    const token = await getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Auth API
export const authAPI = {
  register: async (email: string, password: string, display_name: string) => {
    const response = await api.post('/auth/register', { email, password, display_name });
    await setToken(response.data.access_token);
    return response.data;
  },
  
  login: async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password });
    await setToken(response.data.access_token);
    return response.data;
  },
  
  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
  
  updateProfile: async (updates: any) => {
    const response = await api.put('/auth/profile', updates);
    return response.data;
  },
  
  logout: async () => {
    await removeToken();
  },
  
  isLoggedIn: async () => {
    const token = await getToken();
    return !!token;
  },
  
  registerPushToken: async (pushToken: string) => {
    const response = await api.put('/auth/push-token', { push_token: pushToken });
    return response.data;
  },
  
  removePushToken: async () => {
    const response = await api.delete('/auth/push-token');
    return response.data;
  },
  
  processGoogleAuth: async (sessionId: string) => {
    const response = await api.post('/auth/google', { session_id: sessionId });
    if (response.data.access_token) {
      await setToken(response.data.access_token);
    }
    return response.data;
  },

  processAppleAuth: async (idToken: string, displayName?: string) => {
    const response = await api.post('/auth/apple', { id_token: idToken, display_name: displayName });
    if (response.data.access_token) {
      await setToken(response.data.access_token);
    }
    return response.data;
  },
};

// Peptides API
export const peptidesAPI = {
  getAll: async () => {
    const response = await api.get('/peptides');
    return response.data;
  },
  
  getById: async (id: string) => {
    const response = await api.get(`/peptides/${id}`);
    return response.data;
  },
  
  search: async (query: string) => {
    const response = await api.get(`/peptides/search/${query}`);
    return response.data;
  },
};

// Onboarding API
export const onboardingAPI = {
  save: async (data: { selected_peptides: string[]; interested_peptides: string[] }) => {
    const response = await api.post('/auth/onboarding', data);
    return response.data;
  },
  
  skip: async () => {
    const response = await api.post('/auth/skip-onboarding');
    return response.data;
  },
};

// Profile Picture API
export const profilePictureAPI = {
  update: async (base64Image: string) => {
    const response = await api.put('/auth/profile-picture', { profile_picture: base64Image });
    return response.data;
  },
  
  remove: async () => {
    const response = await api.delete('/auth/profile-picture');
    return response.data;
  },
};

// User Friends List API
export const userFriendsAPI = {
  getFriends: async (userId: string) => {
    const response = await api.get(`/users/${userId}/friends`);
    return response.data;
  },
};

// Favorites API
export const favoritesAPI = {
  getAll: async () => {
    const response = await api.get('/favorites');
    return response.data;
  },
  
  add: async (peptideId: string) => {
    const response = await api.post(`/favorites/${peptideId}`);
    return response.data;
  },
  
  remove: async (peptideId: string) => {
    const response = await api.delete(`/favorites/${peptideId}`);
    return response.data;
  },
};

// Protocols API
export const protocolsAPI = {
  getAll: async () => {
    const response = await api.get('/protocols');
    return response.data;
  },
  
  create: async (data: { name: string; peptides: any[] }) => {
    const response = await api.post('/protocols', data);
    return response.data;
  },
  
  update: async (id: string, data: { name: string; peptides: any[] }) => {
    const response = await api.put(`/protocols/${id}`, data);
    return response.data;
  },
  
  delete: async (id: string) => {
    const response = await api.delete(`/protocols/${id}`);
    return response.data;
  },
  
  toggle: async (id: string) => {
    const response = await api.put(`/protocols/${id}/toggle`);
    return response.data;
  },
};

// Doses API
export const dosesAPI = {
  getAll: async (startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    const response = await api.get(`/doses?${params.toString()}`);
    return response.data;
  },
  
  log: async (data: {
    protocol_id: string;
    peptide_id: string;
    peptide_name: string;
    dose_mcg: number;
    scheduled_date?: string;
    photo_url?: string;
  }) => {
    const response = await api.post('/doses', data);
    return response.data;
  },

  logDose: async (data: {
    peptide_id: string;
    peptide_name: string;
    dose_mcg: number;
    unit?: string;
    timestamp?: string;
    photo_url?: string;
  }) => {
    const response = await api.post('/doses', {
      protocol_id: 'manual',
      peptide_id: data.peptide_id,
      peptide_name: data.peptide_name,
      dose_mcg: data.dose_mcg,
      scheduled_date: data.timestamp ? data.timestamp.split('T')[0] : new Date().toISOString().split('T')[0],
      photo_url: data.photo_url,
    });
    return response.data;
  },

  updatePhoto: async (doseId: string, photoUrl: string) => {
    const response = await api.put(`/doses/${doseId}`, { photo_url: photoUrl });
    return response.data;
  },
  
  delete: async (id: string) => {
    const response = await api.delete(`/doses/${id}`);
    return response.data;
  },
};

// Friends API
export const friendsAPI = {
  getAll: async () => {
    const response = await api.get('/friends');
    return response.data;
  },
  
  getRequests: async () => {
    const response = await api.get('/friends/requests');
    return response.data;
  },
  
  sendRequest: async (userId: string) => {
    const response = await api.post(`/friends/request/${userId}`);
    return response.data;
  },
  
  acceptRequest: async (requestId: string) => {
    const response = await api.put(`/friends/request/${requestId}/accept`);
    return response.data;
  },
  
  declineRequest: async (requestId: string) => {
    const response = await api.put(`/friends/request/${requestId}/decline`);
    return response.data;
  },
  
  remove: async (friendId: string) => {
    const response = await api.delete(`/friends/${friendId}`);
    return response.data;
  },
  
  searchUsers: async (query: string) => {
    const response = await api.get(`/users/search/${query}`);
    return response.data;
  },
};

// Motivations API
export const motivationsAPI = {
  send: async (toUserId: string, message: string) => {
    const response = await api.post('/motivations', { to_user_id: toUserId, message });
    return response.data;
  },
  
  getReceived: async () => {
    const response = await api.get('/motivations/received');
    return response.data;
  },
};

// Leaderboard API
export const leaderboardAPI = {
  get: async () => {
    const response = await api.get('/leaderboard');
    return response.data;
  },
};

// Analytics API
export const analyticsAPI = {
  getDoseHistory: async (startDate: string, endDate: string) => {
    const response = await api.get('/analytics/dose-history', {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },
  getShareCard: async (period: string) => {
    const response = await api.get('/analytics/share-card', {
      params: { period },
    });
    return response.data;
  },
};

// Reminders API
export const remindersAPI = {
  get: async () => {
    const response = await api.get('/reminders');
    return response.data;
  },
  update: async (reminders: Array<{
    peptide_id: string;
    peptide_name: string;
    time: string;
    enabled: boolean;
  }>) => {
    const response = await api.put('/reminders', reminders);
    return response.data;
  },
};

// Dashboard API
export const dashboardAPI = {
  get: async () => {
    const response = await api.get('/dashboard');
    return response.data;
  },
};

// Peptide Requests API
export const peptideRequestsAPI = {
  submit: async (data: {
    peptide_name: string;
    description?: string;
    common_dose_range?: string;
    category?: string;
    notes?: string;
  }) => {
    const response = await api.post('/peptide-requests', data);
    return response.data;
  },
  
  getMyRequests: async () => {
    const response = await api.get('/peptide-requests');
    return response.data;
  },
  
  getAllPending: async () => {
    const response = await api.get('/peptide-requests/all');
    return response.data;
  },
  
  upvote: async (requestId: string) => {
    const response = await api.post(`/peptide-requests/${requestId}/upvote`);
    return response.data;
  },
};

export const cyclesAPI = {
  getAll: async () => {
    const response = await api.get('/cycles');
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/cycles/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/cycles', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put(`/cycles/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/cycles/${id}`);
    return response.data;
  },
};

// ============== VIAL INVENTORY API ==============
export const vialsAPI = {
  getAll: async () => {
    const response = await api.get('/vials');
    return response.data;
  },
  getAllIncludingInactive: async () => {
    const response = await api.get('/vials/all');
    return response.data;
  },
  getLowStock: async () => {
    const response = await api.get('/vials/low-stock');
    return response.data;
  },
  create: async (data: {
    peptide_id: string;
    peptide_name: string;
    total_amount_mg: number;
    cost?: number;
    purchase_date?: string;
    expiry_date?: string;
    reconstitution_ml?: number;
    notes?: string;
  }) => {
    const response = await api.post('/vials', data);
    return response.data;
  },
  update: async (id: string, data: {
    remaining_amount_mg?: number;
    cost?: number;
    expiry_date?: string;
    reconstitution_ml?: number;
    notes?: string;
    is_active?: boolean;
  }) => {
    const response = await api.put(`/vials/${id}`, data);
    return response.data;
  },
  deduct: async (id: string, amount_mcg: number) => {
    const response = await api.post(`/vials/${id}/deduct?amount_mcg=${amount_mcg}`);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/vials/${id}`);
    return response.data;
  },
};

// ============== STACKING PRESETS API ==============
export const stacksAPI = {
  getAll: async () => {
    const response = await api.get('/stacks');
    return response.data;
  },
  getCommunity: async () => {
    const response = await api.get('/stacks/community');
    return response.data;
  },
  create: async (data: {
    name: string;
    description?: string;
    peptides: Array<{
      peptide_id: string;
      peptide_name: string;
      dose_mcg: number;
      frequency: string;
      timing?: string;
    }>;
    category?: string;
    is_public?: boolean;
  }) => {
    const response = await api.post('/stacks', data);
    return response.data;
  },
  update: async (id: string, data: {
    name?: string;
    description?: string;
    peptides?: Array<{
      peptide_id: string;
      peptide_name: string;
      dose_mcg: number;
      frequency: string;
      timing?: string;
    }>;
    category?: string;
    is_public?: boolean;
  }) => {
    const response = await api.put(`/stacks/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/stacks/${id}`);
    return response.data;
  },
  applyToProtocol: async (id: string) => {
    const response = await api.post(`/stacks/${id}/apply`);
    return response.data;
  },
};

// ============== COST TRACKING API ==============
export const costsAPI = {
  getSummary: async () => {
    const response = await api.get('/costs/summary');
    return response.data;
  },
};

// ============== EXPORT API ==============
export const exportAPI = {
  getReport: async (startDate: string, endDate: string) => {
    const response = await api.get(`/export/report?start_date=${startDate}&end_date=${endDate}`);
    return response.data;
  },
  getDosesCSV: async (startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    const response = await api.get(`/export/doses-csv?${params.toString()}`);
    return response.data;
  },
};

// ============== MANUAL REMINDERS API ==============
export const manualRemindersAPI = {
  getAll: async () => {
    const response = await api.get('/reminders/manual');
    return response.data;
  },
  create: async (data: {
    peptide_id?: string;
    peptide_name: string;
    dose_mcg: number;
    dose_unit?: string;
    reminder_time: string;
    days_of_week?: number[];
  }) => {
    const response = await api.post('/reminders/manual', data);
    return response.data;
  },
  update: async (id: string, data: {
    peptide_name?: string;
    dose_mcg?: number;
    dose_unit?: string;
    reminder_time?: string;
    days_of_week?: number[];
    is_active?: boolean;
  }) => {
    const response = await api.put(`/reminders/manual/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/reminders/manual/${id}`);
    return response.data;
  },
};

// ============== WIDGET DATA API ==============
export const widgetAPI = {
  getData: async () => {
    const response = await api.get('/widget/data');
    return response.data;
  },
  getNextDose: async () => {
    const response = await api.get('/widget/next-dose');
    return response.data;
  },
};

// ============== INJECTION SITE API ==============
export const injectionSiteAPI = {
  getSites: async () => {
    const response = await api.get('/injection-sites');
    return response.data;
  },
  logInjection: async (data: {
    dose_id?: string;
    peptide_name: string;
    site_name: string;
    body_area: string;
    notes?: string;
  }) => {
    const response = await api.post('/injection-sites/log', data);
    return response.data;
  },
  getHistory: async (limit = 30) => {
    const response = await api.get(`/injection-sites/history?limit=${limit}`);
    return response.data;
  },
};

// ============== SIDE EFFECTS API ==============
export const sideEffectsAPI = {
  getTypes: async () => {
    const response = await api.get('/side-effects/types');
    return response.data;
  },
  log: async (data: {
    peptide_name?: string;
    dose_id?: string;
    effect_type: string;
    severity?: number;
    description?: string;
    onset_time?: string;
    duration_minutes?: number;
    resolved?: boolean;
  }) => {
    const response = await api.post('/side-effects', data);
    return response.data;
  },
  getAll: async (startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    const response = await api.get(`/side-effects?${params.toString()}`);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put(`/side-effects/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/side-effects/${id}`);
    return response.data;
  },
};

// ============== BLOOD WORK API ==============
export const bloodworkAPI = {
  getMarkers: async () => {
    const response = await api.get('/bloodwork/markers');
    return response.data;
  },
  add: async (data: {
    test_date: string;
    lab_name?: string;
    markers: Array<{ name: string; value: number; unit: string; reference_range?: string; status?: string }>;
    notes?: string;
    photo_url?: string;
  }) => {
    const response = await api.post('/bloodwork', data);
    return response.data;
  },
  getAll: async () => {
    const response = await api.get('/bloodwork');
    return response.data;
  },
  getDetail: async (id: string) => {
    const response = await api.get(`/bloodwork/${id}`);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put(`/bloodwork/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/bloodwork/${id}`);
    return response.data;
  },
  getTrends: async (markerName: string) => {
    const response = await api.get(`/bloodwork/trends/${encodeURIComponent(markerName)}`);
    return response.data;
  },
};

// ============== AI INSIGHTS API ==============
export const insightsAPI = {
  get: async () => {
    const response = await api.get('/insights');
    return response.data;
  },
};

// ============== PROGRESS PHOTOS API ==============
export const progressPhotosAPI = {
  getAll: async (limit = 50) => {
    const response = await api.get(`/progress-photos?limit=${limit}`);
    return response.data;
  },
};

export default api;
