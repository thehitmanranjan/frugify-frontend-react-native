import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../components/Header';
import BottomNav from '../components/BottomNav';
import { AppButton, FormInput, SheetHeader } from '../components/ui';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { RootStackParamList } from '../App';

type NavigationProp = StackNavigationProp<RootStackParamList>;
type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export default function SettingsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { isDarkMode, toggleTheme, theme } = useTheme();
  const { user, logout, sendOtp, verifyOtp, resetPassword } = useAuth();
  const { autoFillTransactionEnabled, toggleAutoFillTransaction, trackIncomeEnabled, toggleTrackIncome, isLoading: settingsLoading } = useSettings();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState<'otp' | 'password'>('otp');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailToken, setEmailToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChangePassword = async () => {
    if (!user?.email) {
      Alert.alert('Email unavailable', 'We could not find the email linked to your profile.');
      return;
    }
    setCurrentStep('otp');
    setPasswordVisible(true);
    setIsLoading(true);
    try {
      await sendOtp(user.email, 'reset_password');
      Alert.alert('Check your inbox', `We sent a verification code to ${user.email}.`);
    } catch (error) {
      Alert.alert('Unable to send code', 'Please try again in a moment.');
      setPasswordVisible(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim() || !user?.email) {
      Alert.alert('Code required', 'Enter the verification code from your email.');
      return;
    }
    setIsLoading(true);
    try {
      const token = await verifyOtp(user.email, otp);
      setEmailToken(token);
      setCurrentStep('password');
    } catch (error) {
      Alert.alert('Invalid code', 'The code could not be verified. Please try again.');
    } finally {
      setIsLoading(false);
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
    if (!user?.email) return;
    setIsLoading(true);
    try {
      await resetPassword(user.email, newPassword, emailToken);
      closePasswordSheet();
      Alert.alert('Password updated', 'Your account password has been changed successfully.');
    } catch (error) {
      Alert.alert('Unable to change password', 'Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const closePasswordSheet = () => {
    setPasswordVisible(false);
    setCurrentStep('otp');
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setEmailToken('');
  };

  const confirmLogout = () => {
    Alert.alert('Sign out of Frugify?', 'You can sign back in at any time.', [
      { text: 'Stay signed in', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const SettingRow = ({
    icon,
    title,
    description,
    onPress,
    trailing,
    danger = false,
    hideDivider = false,
  }: {
    icon: IconName;
    title: string;
    description: string;
    onPress?: () => void;
    trailing?: React.ReactNode;
    danger?: boolean;
    hideDivider?: boolean;
  }) => {
    const content = (
      <>
        <View style={[styles.settingIcon, { backgroundColor: danger ? theme.colors.dangerSoft : theme.colors.surfaceVariant }]}>
          <MaterialCommunityIcons name={icon} size={21} color={danger ? theme.colors.danger : theme.colors.primary} />
        </View>
        <View style={styles.settingCopy}>
          <Text style={[styles.settingTitle, { color: danger ? theme.colors.danger : theme.colors.text }]}>{title}</Text>
          <Text style={[styles.settingDescription, { color: theme.colors.textSecondary }]}>{description}</Text>
        </View>
        {trailing || (onPress && <MaterialCommunityIcons name="chevron-right" size={21} color={theme.colors.placeholder} />)}
      </>
    );
    const rowStyle = [
      styles.settingRow,
      !hideDivider && { borderBottomColor: theme.colors.border, borderBottomWidth: 1 },
    ];

    if (!onPress) return <View style={rowStyle}>{content}</View>;
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  };

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={styles.section}>
      <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>{title}</Text>
      <View style={[styles.sectionCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>{children}</View>
    </View>
  );

  const initials = (user?.name || user?.username || 'F')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <Header title="Settings" subtitle="Your space, tuned to you." />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.profileCard, { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.border }]}>
          <View style={[styles.profileOrb, { backgroundColor: theme.colors.primary }]} />
          <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
            <Text style={[styles.avatarText, { color: theme.colors.onPrimary }]}>{initials}</Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={[styles.profileName, { color: theme.colors.text }]} numberOfLines={1}>{user?.name || 'Frugify member'}</Text>
            <Text style={[styles.profileUsername, { color: theme.colors.textSecondary }]} numberOfLines={1}>@{user?.username || 'username'}</Text>
            <View style={styles.emailRow}>
              <MaterialCommunityIcons name="email-outline" size={13} color={theme.colors.textSecondary} />
              <Text style={[styles.profileEmail, { color: theme.colors.textSecondary }]} numberOfLines={1}>{user?.email || 'No email available'}</Text>
            </View>
          </View>
          <View style={[styles.activeBadge, { backgroundColor: theme.colors.surface }]}>
            <View style={[styles.activeDot, { backgroundColor: theme.colors.success }]} />
            <Text style={[styles.activeText, { color: theme.colors.success }]}>Active</Text>
          </View>
        </View>

        <Section title="PREFERENCES">
          <SettingRow
            icon="theme-light-dark"
            title="Dark mode"
            description={isDarkMode ? 'Deep, calm colors for low light' : 'Switch to a softer evening palette'}
            trailing={
              <Switch
                value={isDarkMode}
                onValueChange={toggleTheme}
                trackColor={{ false: theme.colors.outline, true: theme.colors.primary }}
                thumbColor={theme.colors.surface}
                accessibilityLabel="Toggle dark mode"
              />
            }
          />
          <SettingRow
            icon="wallet-outline"
            title="Track income"
            description={
              trackIncomeEnabled
                ? 'Show income options and income totals'
                : 'Expense-only mode. Income options are hidden'
            }
            trailing={
              <Switch
                value={trackIncomeEnabled}
                onValueChange={toggleTrackIncome}
                disabled={settingsLoading}
                trackColor={{ false: theme.colors.outline, true: theme.colors.primary }}
                thumbColor={theme.colors.surface}
                accessibilityLabel="Toggle income tracking"
              />
            }
          />
          <SettingRow
            icon="bell-badge-outline"
            title="Smart transaction capture"
            description="Create entries from supported payment alerts"
            hideDivider
            trailing={
              <Switch
                value={autoFillTransactionEnabled}
                onValueChange={toggleAutoFillTransaction}
                disabled={settingsLoading}
                trackColor={{ false: theme.colors.outline, true: theme.colors.primary }}
                thumbColor={theme.colors.surface}
                accessibilityLabel="Toggle automatic transaction capture"
              />
            }
          />
        </Section>

        <Section title="MANAGE">
          <SettingRow
            icon="shape-outline"
            title="Categories"
            description="Personalize your income and expense groups"
            onPress={() => navigation.navigate('Categories')}
          />
          <SettingRow
            icon="shield-key-outline"
            title="Change password"
            description="Verify your email to update your password"
            onPress={handleChangePassword}
            hideDivider
          />
        </Section>

        <Section title="SESSION">
          <SettingRow
            icon="logout-variant"
            title="Sign out"
            description="End this session on your device"
            onPress={confirmLogout}
            danger
            hideDivider
          />
        </Section>

        <View style={styles.brandFooter}>
          <MaterialCommunityIcons name="leaf" size={15} color={theme.colors.placeholder} />
          <Text style={[styles.versionText, { color: theme.colors.placeholder }]}>FRUGIFY · VERSION 0.11.0</Text>
        </View>
        <Text style={[styles.footerMessage, { color: theme.colors.placeholder }]}>Small choices. Clearer finances.</Text>
      </ScrollView>
      <BottomNav />

      <Modal visible={passwordVisible} transparent animationType="slide" onRequestClose={closePasswordSheet}>
        <KeyboardAvoidingView
          style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.passwordSheet, { backgroundColor: theme.colors.surface }]}>
            <SheetHeader
              title="Change password"
              subtitle={currentStep === 'otp' ? `Enter the code sent to ${user?.email}.` : 'Choose a new password for your account.'}
              onClose={closePasswordSheet}
            />
            {currentStep === 'otp' ? (
              <FormInput
                label="6-digit verification code"
                icon="shield-key-outline"
                value={otp}
                onChangeText={setOtp}
                placeholder="Enter code"
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
              />
            ) : (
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
            <AppButton
              label={currentStep === 'otp' ? 'Verify code' : 'Update password'}
              onPress={currentStep === 'otp' ? handleVerifyOtp : handleResetPassword}
              loading={isLoading}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 28 },
  profileCard: {
    marginHorizontal: 20,
    marginBottom: 25,
    borderRadius: 25,
    borderWidth: 1,
    padding: 19,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  profileOrb: { position: 'absolute', width: 150, height: 150, borderRadius: 75, right: -75, top: -75, opacity: 0.05 },
  avatar: { width: 62, height: 62, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  avatarText: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  profileCopy: { flex: 1, minWidth: 0 },
  profileName: { fontSize: 18, lineHeight: 23, fontWeight: '800', letterSpacing: -0.35 },
  profileUsername: { fontSize: 12, lineHeight: 17, marginTop: 1 },
  emailRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  profileEmail: { flex: 1, fontSize: 11, lineHeight: 15 },
  activeBadge: { position: 'absolute', right: 12, top: 12, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10 },
  activeDot: { width: 5, height: 5, borderRadius: 3 },
  activeText: { fontSize: 9, fontWeight: '700' },
  section: { marginHorizontal: 20, marginBottom: 22 },
  sectionLabel: { fontSize: 10, lineHeight: 14, fontWeight: '800', letterSpacing: 1.4, marginBottom: 9, marginLeft: 4 },
  sectionCard: { borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  settingRow: { minHeight: 78, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 13 },
  settingIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  settingCopy: { flex: 1, marginRight: 9 },
  settingTitle: { fontSize: 14, lineHeight: 19, fontWeight: '700' },
  settingDescription: { fontSize: 11, lineHeight: 16, marginTop: 3 },
  brandFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 3 },
  versionText: { fontSize: 9, lineHeight: 13, fontWeight: '700', letterSpacing: 1.1 },
  footerMessage: { fontSize: 11, textAlign: 'center', marginTop: 6 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  passwordSheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 34 },
  pressed: { opacity: 0.65 },
});
