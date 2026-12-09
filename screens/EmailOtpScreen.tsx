import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AuthLayout from '../components/AuthLayout';
import { AppButton, ErrorBanner, FormInput } from '../components/ui';
import { apiRequest } from '../lib/apiClient';
import { useTheme } from '../contexts/ThemeContext';

interface EmailOtpScreenProps {
  onOtpVerified: (email: string, emailToken: string) => void;
  onBackToLogin?: () => void;
}

export default function EmailOtpScreen({ onOtpVerified, onBackToLogin }: EmailOtpScreenProps) {
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSendOtp = async () => {
    if (!email.trim()) {
      setError('Enter your username or email address to continue.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await apiRequest('POST', '/api/user/send-otp', { email, type: 'new_user' });
      setStep('otp');
    } catch (requestError: any) {
      setError(requestError?.message || 'Unable to send the verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await apiRequest<{ email_token: string }>('POST', '/api/user/verify-otp', {
        email,
        otp,
      });
      onOtpVerified(email, response.email_token);
    } catch (requestError: any) {
      setError(requestError?.message || 'Unable to verify this code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={step === 'email' ? 'Let’s get\nyou started.' : 'Check your\ninbox.'}
      subtitle={
        step === 'email'
          ? 'First, verify your email. Then we can build your personal Frugify space.'
          : `We sent a 6-digit verification code to ${email}. It may take a moment to arrive.`
      }
      eyebrow={step === 'email' ? 'CREATE YOUR ACCOUNT' : 'EMAIL VERIFICATION'}
      onBack={onBackToLogin}
      footer={
        <View style={styles.footerRow}>
          <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>Already have an account?</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Sign in" onPress={onBackToLogin} hitSlop={8} style={({ pressed }) => pressed && styles.pressed}>
            <Text style={[styles.footerLink, { color: theme.colors.primary }]}>Sign in</Text>
          </Pressable>
        </View>
      }
    >
      <View style={styles.stepRow}>
        {[0, 1].map((item) => (
          <View
            key={item}
            style={[
              styles.stepSegment,
              { backgroundColor: (step === 'email' ? 0 : 1) >= item ? theme.colors.primary : theme.colors.surfaceVariant },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.stepLabel, { color: theme.colors.textSecondary }]}>
        {step === 'email' ? 'STEP 1 OF 2 · YOUR EMAIL' : 'STEP 2 OF 2 · VERIFY CODE'}
      </Text>

      {!!error && <ErrorBanner message={error} />}

      {step === 'email' ? (
        <>
          <FormInput
            label="Username or email"
            icon="email-outline"
            placeholder="you@example.com"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setError('');
            }}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            autoFocus
          />
          <AppButton label="Send verification code" icon="arrow-right" onPress={handleSendOtp} loading={loading} />
        </>
      ) : (
        <>
          <FormInput
            label="Verification code"
            icon="shield-key-outline"
            placeholder="Enter 6-digit code"
            value={otp}
            onChangeText={(value) => {
              setOtp(value);
              setError('');
            }}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
            onSubmitEditing={handleVerifyOtp}
          />
          <AppButton label="Verify and continue" icon="check" onPress={handleVerifyOtp} loading={loading} />
          <AppButton
            label="Use a different email"
            variant="ghost"
            compact
            onPress={() => {
              setStep('email');
              setOtp('');
              setError('');
            }}
            style={styles.changeEmail}
          />
        </>
      )}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  stepRow: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 10,
  },
  stepSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  stepLabel: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 22,
  },
  changeEmail: {
    alignSelf: 'center',
    marginTop: 12,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.6,
  },
});
