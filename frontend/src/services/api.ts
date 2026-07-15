import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../config';

// Global reference for triggering client logouts on 401
let logoutCallback: (() => Promise<void>) | null = null;

export const setGlobalLogoutCallback = (callback: () => Promise<void>) => {
  logoutCallback = callback;
};

/**
 * Custom fetch wrapper that automatically fetches the JWT token from SecureStore,
 * appends the Authorization: Bearer <token> header, and handles 401 Unauthorized logouts.
 */
export const authenticatedFetch = async (path: string, options: RequestInit = {}): Promise<Response> => {
  const token = await SecureStore.getItemAsync('mindsync_token');
  
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  } as Record<string, string>;

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const cleanPath = path.startsWith('/') ? path : `/${path}`;

  try {
    const response = await fetch(`${API_URL}${cleanPath}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      console.warn("[API Interceptor] HTTP 401 Unauthorized encountered. Wiping local state...");
      if (logoutCallback) {
        await logoutCallback();
      }
    }

    return response;
  } catch (error) {
    console.error("[API Interceptor] Network failure:", error);
    throw error;
  }
};
