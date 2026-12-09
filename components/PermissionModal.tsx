import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';
import { AppButton } from './ui';

interface PermissionModalProps {
  visible: boolean;
  title: string;
  message: string;
  onAllow: () => void;
  onCancel: () => void;
  onDontAskAgain: () => void;
}

export default function PermissionModal({
  visible,
  title,
  message,
  onAllow,
  onCancel,
  onDontAskAgain,
}: PermissionModalProps) {
  const { theme } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.overlay, { backgroundColor: theme.colors.backdrop }]}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.overlayContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={[styles.container, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.header}>
              <View style={[styles.iconContainer, { backgroundColor: theme.colors.primaryContainer }]}>
                <MaterialCommunityIcons
                  name="bell-ring-outline"
                  size={32}
                  color={theme.colors.primary}
                />
              </View>
              <Text
                style={[styles.title, { color: theme.colors.text }]}
                accessibilityRole="header"
              >
                {title}
              </Text>
            </View>

            <Text style={[styles.message, { color: theme.colors.textSecondary }]}>
              {message}
            </Text>

            <View style={styles.buttonContainer}>
              <AppButton
                label="Allow"
                icon="check"
                onPress={onAllow}
                style={styles.button}
              />
              <AppButton
                label="Cancel"
                variant="outline"
                onPress={onCancel}
                style={styles.button}
              />
              <AppButton
                label="Don't Ask Again"
                variant="ghost"
                onPress={onDontAskAgain}
                style={styles.button}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    paddingHorizontal: 20,
  },
  scrollView: {
    width: '100%',
  },
  overlayContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
  },
  container: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 28,
    padding: 24,
    elevation: 4,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.1,
    shadowRadius: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  iconContainer: {
    width: 68,
    height: 68,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    marginBottom: 26,
  },
  buttonContainer: {
    gap: 11,
  },
  button: {
    minHeight: 54,
    borderRadius: 18,
  },
});
