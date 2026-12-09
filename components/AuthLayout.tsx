import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { BrandMark } from './ui';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  onBack?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export default function AuthLayout({
  title,
  subtitle,
  eyebrow = 'MONEY, MADE SIMPLE',
  onBack,
  children,
  footer,
}: AuthLayoutProps) {
  const { theme } = useTheme();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.hero }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={[styles.flex, { backgroundColor: theme.colors.background }]}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={[styles.hero, { backgroundColor: theme.colors.hero }]}>
            <View style={[styles.orbLarge, { backgroundColor: theme.colors.heroAccent }]} />
            <View style={[styles.orbSmall, { borderColor: theme.colors.heroAccent }]} />
            <View style={styles.brandRow}>
              {onBack ? (
                <Pressable
                  onPress={onBack}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  hitSlop={10}
                  style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
                >
                  <MaterialCommunityIcons name="arrow-left" size={23} color={theme.colors.heroText} />
                </Pressable>
              ) : (
                <BrandMark size={42} inverse />
              )}
              <Text style={[styles.brandName, { color: theme.colors.heroText }]}>frugify</Text>
              <View style={styles.securePill}>
                <MaterialCommunityIcons name="shield-check-outline" size={14} color={theme.colors.heroAccent} />
                <Text style={[styles.secureText, { color: theme.colors.heroAccent }]}>Secure</Text>
              </View>
            </View>
            <Text style={[styles.eyebrow, { color: theme.colors.heroAccent }]}>{eyebrow}</Text>
            <Text style={[styles.title, { color: theme.colors.heroText }]}>{title}</Text>
            <Text style={[styles.subtitle, { color: theme.colors.heroMuted }]}>{subtitle}</Text>
          </View>

          <View
            style={[
              styles.formCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                shadowColor: theme.dark ? '#000000' : '#173F33',
              },
            ]}
          >
            {children}
          </View>
          {footer && <View style={styles.footer}>{footer}</View>}
          <View style={styles.trustRow}>
            <MaterialCommunityIcons name="lock-outline" size={13} color={theme.colors.placeholder} />
            <Text style={[styles.trustText, { color: theme.colors.placeholder }]}>
              Your financial data stays private and encrypted
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 26,
  },
  hero: {
    minHeight: 300,
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 72,
    overflow: 'hidden',
  },
  orbLarge: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 115,
    right: -105,
    top: 55,
    opacity: 0.08,
  },
  orbSmall: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    right: 38,
    top: 145,
    borderWidth: 1,
    opacity: 0.16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 42,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  brandName: {
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginLeft: 11,
  },
  securePill: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  secureText: {
    fontSize: 11,
    fontWeight: '600',
  },
  eyebrow: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 1.8,
    marginBottom: 10,
  },
  title: {
    maxWidth: 340,
    fontSize: 34,
    lineHeight: 41,
    fontWeight: '800',
    letterSpacing: -1.2,
    marginBottom: 10,
  },
  subtitle: {
    maxWidth: 330,
    fontSize: 15,
    lineHeight: 22,
  },
  formCard: {
    marginHorizontal: 18,
    marginTop: -42,
    borderRadius: 28,
    borderWidth: 1,
    padding: 22,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 8,
  },
  footer: {
    paddingHorizontal: 22,
    marginTop: 20,
    alignItems: 'center',
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 30,
    marginTop: 24,
  },
  trustText: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.65,
  },
});
