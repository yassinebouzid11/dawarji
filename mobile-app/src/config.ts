import Constants from 'expo-constants';

const expoExtraConfig = Constants.expoConfig?.extra ?? {};

const envApiUrl = process.env.EXPO_PUBLIC_API_URL;
const appExtraApiUrl = typeof expoExtraConfig?.apiUrl === 'string' ? expoExtraConfig.apiUrl : undefined;

export const API_URL = (envApiUrl || appExtraApiUrl || 'http://localhost:5000').trim();

export const API_BASE_URL = `${API_URL.replace(/\/$/, '')}/api`;
