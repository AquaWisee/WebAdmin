import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { AuthenticatedHome } from './src/screens/AuthenticatedHome';
import { LoginScreen } from './src/screens/LoginScreen';
import { logoutSession } from './src/services/authApi';
import {
  clearSession,
  loadSession,
  saveSession,
} from './src/services/sessionStorage';
import { isWebStaffRole, TokenResponse } from './src/types/auth';

export default function App() {
  const [session, setSession] = useState<TokenResponse | null>(() => {
    const existing = loadSession();
    if (existing && isWebStaffRole(existing.user.role)) {
      return existing;
    }
    clearSession();
    return null;
  });

  const handleLoginSuccess = (nextSession: TokenResponse) => {
    saveSession(nextSession);
    setSession(nextSession);
  };

  const handleSignOut = async () => {
    if (session?.refreshToken) {
      await logoutSession(session.refreshToken);
    }
    clearSession();
    setSession(null);
  };

  return (
    <>
      <StatusBar style={session ? 'dark' : 'light'} />
      {session ? (
        <AuthenticatedHome session={session} onSignOut={handleSignOut} />
      ) : (
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      )}
    </>
  );
}
