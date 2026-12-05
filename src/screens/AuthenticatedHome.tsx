import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TokenResponse, UserRole } from '../types/auth';

interface AuthenticatedHomeProps {
  session: TokenResponse;
  onSignOut: () => Promise<void>;
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  FACILITY_MANAGER: 'Facility Manager',
  SUPERVISOR: 'Supervisor',
  TECHNICIAN: 'Technician',
};

export function AuthenticatedHome({ session, onSignOut }: AuthenticatedHomeProps) {
  const [signingOut, setSigningOut] = useState(false);
  const { user } = session;

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.kicker}>AQUAWISE WEB ADMIN</Text>
            <Text style={styles.title}>Welcome, {user.fullName}</Text>
          </View>
          <View style={styles.rolePill}>
            <Text style={styles.rolePillText}>{ROLE_LABELS[user.role]}</Text>
          </View>
        </View>

        <View style={styles.details}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Email</Text>
            <Text style={styles.detailValue}>{user.email}</Text>
          </View>
          {user.employeeNo ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Employee No.</Text>
              <Text style={styles.detailValue}>{user.employeeNo}</Text>
            </View>
          ) : null}
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Assigned Facilities</Text>
            <Text style={styles.detailValue}>
              {user.role === 'ADMIN'
                ? 'All facilities'
                : `${user.facilityIds.length}`}
            </Text>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.signOutButton,
            pressed && !signingOut && styles.signOutButtonPressed,
          ]}
          onPress={handleSignOut}
          disabled={signingOut}
          accessibilityRole="button"
        >
          <Text style={styles.signOutText}>
            {signingOut ? 'Signing out...' : 'Sign Out'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 540,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 20,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
  },
  rolePill: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  rolePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
  },
  details: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    gap: 10,
    marginBottom: 24,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  signOutButton: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutButtonPressed: {
    backgroundColor: '#F8FAFC',
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
});
