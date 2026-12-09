import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AuthLayout from '../components/AuthLayout';
import { AppButton, ErrorBanner, FormInput } from '../components/ui';
import { apiRequest } from '../lib/apiClient';
import { useTheme } from '../contexts/ThemeContext';

interface SignupScreenProps {
  onSignupSuccess: () => void;
  onBackToLogin?: () => void;
  verifiedEmail?: string;
  emailToken?: string;
}

export default function SignupScreen({
  onSignupSuccess,
  onBackToLogin,
  verifiedEmail = '',
  emailToken = '',
}: SignupScreenProps) {
  const { theme } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(verifiedEmail);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSignup = async () => {
    if (!name.trim() || !email.trim() || !username.trim() || !password.trim() || !confirmPassword.trim()) {
      setError('Complete all required fields to create your account.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (phoneNumber.trim() && !/^\d{10,15}$/.test(phoneNumber)) {
      setError('Enter a valid phone number with 10 to 15 digits.');
      return;
    }
    if (password.length < 6) {
      setError('Your password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please check both fields.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const signupData: any = { name, email, phone_number: phoneNumber, username, password };
      if (emailToken) signupData.email_token = emailToken;
      await apiRequest('POST', '/api/user/signup', signupData);
      Alert.alert('Account created', 'Your Frugify space is ready. Sign in to continue.');
      onSignupSuccess();
    } catch (requestError: any) {
      setError(requestError?.message || 'Unable to create your account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={'Make money\nfeel simple.'}
      subtitle="A few details and your personal finance space is ready. Your verified email is already locked in."
      eyebrow="YOUR FRUGIFY PROFILE"
      onBack={onBackToLogin}
    >
      <View style={styles.formIntro}>
        <Text style={[styles.formTitle, { color: theme.colors.text }]}>Tell us about you</Text>
        <Text style={[styles.formSubtitle, { color: theme.colors.textSecondary }]}>Fields marked with * are required</Text>
      </View>
      {!!error && <ErrorBanner message={error} />}

      <FormInput
        label="Full name *"
        icon="account-outline"
        placeholder="What should we call you?"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
      />

      {!!verifiedEmail && (
        <View style={[styles.verifiedBadge, { backgroundColor: theme.colors.successSoft }]}>
          <MaterialCommunityIcons name="check-decagram" size={16} color={theme.colors.success} />
          <Text style={[styles.verifiedText, { color: theme.colors.success }]}>Email verified</Text>
        </View>
      )}
      <FormInput
        label="Email address *"
        icon="email-outline"
        placeholder="you@example.com"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        editable={!verifiedEmail}
      />
      <FormInput
        label="Phone number (optional)"
        icon="phone-outline"
        placeholder="10–15 digits"
        value={phoneNumber}
        onChangeText={setPhoneNumber}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <FormInput
        label="Username *"
        icon="at"
        placeholder="Choose a unique username"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoComplete="username"
      />
      <FormInput
        label="Password *"
        icon="lock-outline"
        placeholder="At least 6 characters"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
        onRightIconPress={() => setShowPassword((value) => !value)}
        autoComplete="new-password"
      />
      <FormInput
        label="Confirm password *"
        icon="lock-check-outline"
        placeholder="Repeat your password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry={!showConfirmPassword}
        rightIcon={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
        onRightIconPress={() => setShowConfirmPassword((value) => !value)}
        onSubmitEditing={handleSignup}
      />

      <AppButton label="Create my account" icon="arrow-right" onPress={handleSignup} loading={loading} />
      <Text style={[styles.privacyText, { color: theme.colors.placeholder }]}>
        Your information is used only to create and secure your Frugify account.
      </Text>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  formIntro: {
    marginBottom: 22,
  },
  formTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  formSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  verifiedBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 10,
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: '700',
  },
  privacyText: {
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 10,
  },
});
