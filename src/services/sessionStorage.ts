import { Platform } from 'react-native';
import { TokenResponse } from '../types/auth';

const STORAGE_KEY = 'aquawise.webadmin.session';

let memorySession: TokenResponse | null = null;

export function loadSession(): TokenResponse | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as TokenResponse;
    } catch {
      return null;
    }
  }
  return memorySession;
}

export function saveSession(session: TokenResponse): void {
  memorySession = session;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  }
}

export function clearSession(): void {
  memorySession = null;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
}
