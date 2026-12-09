import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function BrandMark({ size = 42, inverse = false }: { size?: number; inverse?: boolean }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.brandMark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.32,
          backgroundColor: inverse ? theme.colors.heroAccent : theme.colors.primary,
        },
      ]}
    >
      <MaterialCommunityIcons
        name="leaf"
        size={size * 0.55}
        color={inverse ? theme.colors.hero : theme.colors.onPrimary}
      />
      <View
        style={[
          styles.brandDot,
          {
            backgroundColor: inverse ? theme.colors.hero : theme.colors.heroAccent,
            borderColor: inverse ? theme.colors.heroAccent : theme.colors.primary,
          },
        ]}
      />
    </View>
  );
}

interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
  backgroundColor?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  color,
  backgroundColor,
  size = 21,
  style,
  children,
}: IconButtonProps) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: backgroundColor || theme.colors.surfaceVariant },
        pressed && styles.pressed,
        style,
      ]}
    >
      {children || <MaterialCommunityIcons name={icon} size={size} color={color || theme.colors.text} />}
    </Pressable>
  );
}

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
  compact = false,
}: AppButtonProps) {
  const { theme } = useTheme();
  const palette = {
    primary: { background: theme.colors.primary, text: theme.colors.onPrimary, border: theme.colors.primary },
    secondary: { background: theme.colors.surfaceVariant, text: theme.colors.text, border: theme.colors.surfaceVariant },
    outline: { background: 'transparent', text: theme.colors.text, border: theme.colors.outline },
    ghost: { background: 'transparent', text: theme.colors.primary, border: 'transparent' },
    danger: { background: theme.colors.dangerSoft, text: theme.colors.danger, border: theme.colors.dangerSoft },
  }[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
        pressed && !isDisabled && styles.buttonPressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <>
          {icon && <MaterialCommunityIcons name={icon} size={compact ? 18 : 20} color={palette.text} />}
          <Text style={[styles.buttonText, compact && styles.buttonTextCompact, { color: palette.text }]}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

interface FormInputProps extends TextInputProps {
  label?: string;
  icon?: IconName;
  rightIcon?: IconName;
  onRightIconPress?: () => void;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

export function FormInput({
  label,
  icon,
  rightIcon,
  onRightIconPress,
  error,
  containerStyle,
  style,
  ...inputProps
}: FormInputProps) {
  const { theme } = useTheme();
  return (
    <View style={[styles.field, containerStyle]}>
      {label && <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>{label}</Text>}
      <View
        style={[
          styles.inputShell,
          {
            backgroundColor: theme.colors.surfaceVariant,
            borderColor: error ? theme.colors.danger : theme.colors.surfaceVariant,
          },
        ]}
      >
        {icon && (
          <MaterialCommunityIcons
            name={icon}
            size={20}
            color={theme.colors.placeholder}
            style={styles.inputIcon}
          />
        )}
        <TextInput
          placeholderTextColor={theme.colors.placeholder}
          selectionColor={theme.colors.primary}
          style={[styles.input, { color: theme.colors.text }, style]}
          {...inputProps}
        />
        {rightIcon && (
          <Pressable
            onPress={onRightIconPress}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Toggle input visibility"
            style={styles.rightIcon}
          >
            <MaterialCommunityIcons name={rightIcon} size={21} color={theme.colors.placeholder} />
          </Pressable>
        )}
      </View>
      {!!error && <Text style={[styles.fieldError, { color: theme.colors.danger }]}>{error}</Text>}
    </View>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionCopy}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{title}</Text>
        {subtitle && <Text style={[styles.sectionSubtitle, { color: theme.colors.textSecondary }]}>{subtitle}</Text>}
      </View>
      {actionLabel && onAction && (
        <Pressable onPress={onAction} hitSlop={8} style={({ pressed }) => pressed && styles.pressed}>
          <Text style={[styles.sectionAction, { color: theme.colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function SheetHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  return (
    <>
      <View style={[styles.sheetHandle, { backgroundColor: theme.colors.outline }]} />
      <View style={styles.sheetHeader}>
        <View style={styles.sectionCopy}>
          <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>{title}</Text>
          {subtitle && <Text style={[styles.sheetSubtitle, { color: theme.colors.textSecondary }]}>{subtitle}</Text>}
        </View>
        <IconButton icon="close" onPress={onClose} accessibilityLabel="Close" />
      </View>
    </>
  );
}

export function ErrorBanner({ message, style }: { message: string; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.errorBanner, { backgroundColor: theme.colors.dangerSoft }, style]}>
      <MaterialCommunityIcons name="alert-circle-outline" size={19} color={theme.colors.danger} />
      <Text style={[styles.errorBannerText, { color: theme.colors.danger }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brandMark: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  brandDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    right: 5,
    top: 5,
    borderWidth: 1.5,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.65,
  },
  button: {
    minHeight: 54,
    paddingHorizontal: 20,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  buttonCompact: {
    minHeight: 44,
    paddingHorizontal: 15,
    borderRadius: 14,
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  buttonTextCompact: {
    fontSize: 14,
    lineHeight: 19,
  },
  field: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 2,
  },
  inputShell: {
    minHeight: 54,
    borderRadius: 17,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    paddingVertical: 14,
    paddingHorizontal: 0,
  },
  rightIcon: {
    padding: 8,
    marginRight: -8,
  },
  fieldError: {
    fontSize: 12,
    marginTop: 6,
    marginLeft: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionCopy: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  sectionAction: {
    fontSize: 14,
    fontWeight: '700',
  },
  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 20,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 22,
  },
  sheetTitle: {
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  sheetSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  errorBanner: {
    borderRadius: 15,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginBottom: 18,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
});
