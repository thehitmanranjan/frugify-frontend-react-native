import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AuthLayout from '../components/AuthLayout';
import { AppButton, ErrorBanner, FormInput, SheetHeader } from '../components/ui';
import { GoogleOAuthModal } from '../components/GoogleOAuthModal';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

export default function LoginScreen({ onCreateAccount }: { onCreateAccount: () => void }) {
  const { login, sendOtp, verifyOtp, forgotPassword } = useAuth();
  const { theme } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [signupPrompt, setSignupPrompt] = useState(false);

  const [resetVisible, setResetVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState<'email' | 'otp' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailToken, setEmailToken] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Missing details', 'Enter your username or email and password to continue.');
      return;
    }
    setLoading(true);
    setSignupPrompt(false);
    try {
      await login(username, password);
    } catch (error: any) {
      if (error?.message?.includes('User not found') || error?.message?.includes('404')) {
        setSignupPrompt(true);
      } else {
        Alert.alert('Unable to sign in', error?.message || 'Please check your details and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setCurrentStep('email');
    setEmail('');
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setEmailToken('');
  };

  const closeReset = () => {
    setResetVisible(false);
    resetForm();
  };

  const handleSendOtp = async () => {
    if (!email.trim()) {
      Alert.alert('Email required', 'Enter your username or email to receive a reset code.');
      return;
    }
    setResetLoading(true);
    try {
      await sendOtp(email, 'reset_password');
      setCurrentStep('otp');
      Alert.alert('Code sent', 'Check your registered email for the reset code.');
    } catch (error) {
      Alert.alert('Unable to send code', 'Please try again in a moment.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      Alert.alert('Code required', 'Enter the verification code from your email.');
      return;
    }
    setResetLoading(true);
    try {
      const token = await verifyOtp(email, otp);
      setEmailToken(token);
      setCurrentStep('password');
    } catch (error) {
      Alert.alert('Invalid code', 'The code could not be verified. Please try again.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword.trim() || newPassword.length < 6) {
      Alert.alert('Choose a stronger password', 'Your new password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Enter the same password in both fields.');
      return;
    }
    setResetLoading(true);
    try {
      await forgotPassword(email, newPassword, emailToken);
      closeReset();
      Alert.alert('Password updated', 'You can now sign in with your new password.');
    } catch (error) {
      Alert.alert('Unable to reset password', 'Please try again.');
    } finally {
      setResetLoading(false);
    }
  };

  const resetAction = currentStep === 'email' ? handleSendOtp : currentStep === 'otp' ? handleVerifyOtp : handleResetPassword;
  const resetActionLabel = currentStep === 'email' ? 'Send reset code' : currentStep === 'otp' ? 'Verify code' : 'Update password';

  return (
    <>
      <AuthLayout
        title={'Welcome\nback.'}
        subtitle="Your money has a story. Sign in to see where it is going and make every rupee count."
        footer={
          <View style={styles.footerRow}>
            <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>New to Frugify?</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Create an account" onPress={onCreateAccount} hitSlop={8} style={({ pressed }) => pressed && styles.pressed}>
              <Text style={[styles.footerLink, { color: theme.colors.primary }]}>Create an account</Text>
            </Pressable>
          </View>
        }
      >
        <FormInput
          label="Username or email"
          icon="account-outline"
          placeholder="you@example.com"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoComplete="username"
          returnKeyType="next"
        />
        <FormInput
          label="Password"
          icon="lock-outline"
          placeholder="Enter your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
          onRightIconPress={() => setShowPassword((value) => !value)}
          autoComplete="password"
          containerStyle={styles.passwordField}
          onSubmitEditing={handleLogin}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Forgot password"
          onPress={() => {
            setCurrentStep('email');
            setResetVisible(true);
          }}
          hitSlop={8}
          style={({ pressed }) => [styles.forgotButton, pressed && styles.pressed]}
        >
          <Text style={[styles.forgotText, { color: theme.colors.primary }]}>Forgot password?</Text>
        </Pressable>

        {signupPrompt && (
          <View style={styles.signupPrompt}>
            <ErrorBanner message="We couldn't find an account with those details." />
            <AppButton label="Create a new account" variant="secondary" compact onPress={onCreateAccount} />
          </View>
        )}

        <AppButton label="Sign in" icon="arrow-right" onPress={handleLogin} loading={loading} />

        <View style={styles.dividerRow}>
          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
          <Text style={[styles.dividerText, { color: theme.colors.placeholder }]}>or continue with</Text>
          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
        </View>
        <AppButton
          label="Google"
          icon="google"
          variant="outline"
          onPress={() => setShowGoogleModal(true)}
          disabled={loading}
        />
      </AuthLayout>

      <Modal visible={resetVisible} transparent animationType="slide" onRequestClose={closeReset}>
        <KeyboardAvoidingView
          style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.resetSheet, { backgroundColor: theme.colors.surface }]}>
            <SheetHeader
              title="Reset password"
              subtitle={
                currentStep === 'email'
                  ? 'We will send a secure code to your registered email.'
                  : currentStep === 'otp'
                    ? `Enter the code sent to ${email}.`
                    : 'Choose a new password for your account.'
              }
              onClose={closeReset}
            />
            {currentStep === 'email' && (
              <FormInput
                label="Username or email"
                icon="email-outline"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoFocus
              />
            )}
            {currentStep === 'otp' && (
              <FormInput
                label="6-digit code"
                icon="shield-key-outline"
                value={otp}
                onChangeText={setOtp}
                placeholder="••••••"
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
              />
            )}
            {currentStep === 'password' && (
              <>
                <FormInput
                  label="New password"
                  icon="lock-outline"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="At least 6 characters"
                  secureTextEntry
                  autoFocus
                />
                <FormInput
                  label="Confirm new password"
                  icon="lock-check-outline"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Repeat your password"
                  secureTextEntry
                />
              </>
            )}
            <AppButton label={resetActionLabel} onPress={resetAction} loading={resetLoading} />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <GoogleOAuthModal
        visible={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
        onSuccess={() => setShowGoogleModal(false)}
        theme={theme}
      />
    </>
  );
}

const styles = StyleSheet.create({
  passwordField: {
    marginBottom: 8,
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginBottom: 22,
    paddingVertical: 4,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '500',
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
  signupPrompt: {
    marginBottom: 16,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  resetSheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 34,
  },
  pressed: {
    opacity: 0.6,
  },
});
