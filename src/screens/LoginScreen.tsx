import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  API_BASE_URL,
  ApiRequestError,
  loginWithPassword,
  logoutSession,
} from '../services/authApi';
import { isWebStaffRole, TokenResponse } from '../types/auth';

interface LoginScreenProps {
  onLoginSuccess: (session: TokenResponse) => void;
}

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const { width } = useWindowDimensions();
  const showHero = width >= 900;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your work email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const session = await loginWithPassword(trimmedEmail, password);

      if (!isWebStaffRole(session.user.role)) {
        await logoutSession(session.refreshToken);
        setErrorMessage(
          'Web access is for Administrators, Facility Managers, and Maintenance Supervisors. Technicians sign in on the AquaWise mobile app.'
        );
        return;
      }

      onLoginSuccess(session);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('An unexpected error occurred while signing in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.splitContainer}>
        {showHero ? (
          <View style={styles.heroPanel}>
            <View style={styles.heroBrand}>
              <View style={styles.heroLogo}>
                <Text style={styles.heroLogoText}>💧</Text>
              </View>
              <Text style={styles.heroBrandText}>AQUAWISE</Text>
            </View>

            <View style={styles.heroCenter}>
              <Text style={styles.heroTitle}>
                Find a likely leak in hours,{'\n'}not on next month&apos;s bill.
              </Text>
              <Text style={styles.heroBody}>
                Live flow, tank and pump readings for every monitored zone.
                Abnormal flow becomes an alert, the alert becomes a work order,
                and every repair is verified against real readings.
              </Text>

              <View style={styles.featureRow}>
                <View style={styles.featureCard}>
                  <Text style={styles.featureIcon}>◎</Text>
                  <Text style={styles.featureTitle}>Zone flow</Text>
                  <Text style={styles.featureSub}>
                    Kitchen · Laundry · Restroom
                  </Text>
                </View>
                <View style={styles.featureCard}>
                  <Text style={styles.featureIcon}>🔔</Text>
                  <Text style={styles.featureTitle}>Real-time alerts</Text>
                  <Text style={styles.featureSub}>Within 5 s, no refresh</Text>
                </View>
                <View style={styles.featureCard}>
                  <Text style={styles.featureIcon}>🔧</Text>
                  <Text style={styles.featureTitle}>Verified repairs</Text>
                  <Text style={styles.featureSub}>
                    Photos + post-repair readings
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.heroFooter}>
              ACLC College of Mandaue · BSCS Capstone 2026
            </Text>
          </View>
        ) : null}

        <ScrollView
          style={styles.formScroll}
          contentContainerStyle={styles.formScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formCard}>
            {!showHero ? (
              <View style={styles.mobileBrand}>
                <View style={styles.heroLogo}>
                  <Text style={styles.heroLogoText}>💧</Text>
                </View>
                <Text style={styles.mobileBrandText}>AQUAWISE</Text>
              </View>
            ) : null}

            <Text style={styles.heading}>Sign in</Text>
            <Text style={styles.subheading}>
              Use the account your administrator created for you.
            </Text>

            {errorMessage ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="name@aquawise.local"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                returnKeyType="next"
                editable={!submitting}
              />
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Password</Text>
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                  disabled={submitting}
                >
                  <Text style={styles.toggleText}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </Pressable>
              </View>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Enter your password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                editable={!submitting}
              />
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.submitButton,
                submitting && styles.submitButtonDisabled,
                pressed && !submitting && styles.submitButtonPressed,
              ]}
              onPress={handleSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Sign in to AQUAWISE Web Admin"
            >
              {submitting ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text style={styles.submitButtonText}>Signing in...</Text>
                </View>
              ) : (
                <Text style={styles.submitButtonText}>Sign in</Text>
              )}
            </Pressable>

            <View style={styles.infoNote}>
              <Text style={styles.infoNoteText}>
                ⓘ Web access is for Administrators, Facility Managers and
                Maintenance Supervisors. Technicians sign in on the AquaWise
                mobile app.
              </Text>
            </View>

            <Text style={styles.footerHint}>API: {API_BASE_URL}</Text>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  splitContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  heroPanel: {
    flex: 1.05,
    backgroundColor: '#0B1B2B',
    padding: 40,
    justifyContent: 'space-between',
  },
  heroBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroLogo: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#0E7490',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLogoText: {
    fontSize: 16,
  },
  heroBrandText: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1,
  },
  heroCenter: {
    maxWidth: 480,
  },
  heroTitle: {
    color: '#F8FAFC',
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 38,
    marginBottom: 14,
  },
  heroBody: {
    color: '#94A3B8',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 28,
  },
  featureRow: {
    flexDirection: 'row',
    gap: 12,
  },
  featureCard: {
    flex: 1,
    backgroundColor: '#11253A',
    borderWidth: 1,
    borderColor: '#1E3A54',
    borderRadius: 10,
    padding: 14,
  },
  featureIcon: {
    fontSize: 15,
    color: '#38BDF8',
    marginBottom: 8,
  },
  featureTitle: {
    color: '#F1F5F9',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 3,
  },
  featureSub: {
    color: '#94A3B8',
    fontSize: 11,
    lineHeight: 15,
  },
  heroFooter: {
    color: '#64748B',
    fontSize: 12,
  },
  formScroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  formScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  formCard: {
    width: '100%',
    maxWidth: 400,
  },
  mobileBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 24,
  },
  mobileBrandText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: 0.8,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  subheading: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 24,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
    marginBottom: 18,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    lineHeight: 18,
  },
  fieldGroup: {
    marginBottom: 18,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0E7490',
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  submitButton: {
    height: 44,
    borderRadius: 9,
    backgroundColor: '#0E7490',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitButtonPressed: {
    backgroundColor: '#0B5E75',
  },
  submitButtonDisabled: {
    backgroundColor: '#67E8F9',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  infoNote: {
    marginTop: 18,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 9,
    padding: 12,
  },
  infoNoteText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  footerHint: {
    marginTop: 16,
    textAlign: 'center',
    fontSize: 11,
    color: '#94A3B8',
  },
});
