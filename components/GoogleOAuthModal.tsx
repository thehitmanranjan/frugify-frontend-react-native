import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabaseClient';
import { AppButton, SheetHeader } from './ui';

interface GoogleOAuthModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  theme: any;
}

export const GoogleOAuthModal: React.FC<GoogleOAuthModalProps> = ({
  visible,
  onClose,
  onSuccess,
  theme,
}) => {
  const [isLoading, setIsLoading] = useState(false);

  const handleOAuthFlow = async () => {
    try {
      setIsLoading(true);

      // Get the OAuth URL from Supabase
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'com.thehitmanranjan.frugify://auth/callback',
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        throw error;
      }

      if (data.url) {
        console.log('Opening OAuth URL:', data.url);

        // Open the OAuth URL in the system browser
        const supported = await Linking.canOpenURL(data.url);
        if (supported) {
          await Linking.openURL(data.url);
          onClose(); // Close the modal as user will be redirected to browser
        } else {
          throw new Error('Cannot open authentication URL');
        }
      } else {
        throw new Error('No authentication URL received');
      }
    } catch (error: any) {
      console.error('OAuth error:', error);
      Alert.alert('Authentication Error', error.message || 'Failed to initiate Google authentication.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaView
        edges={['top']}
        style={[styles.modalContainer, { backgroundColor: theme.colors.backdrop }]}
      >
        <SafeAreaView
          edges={['bottom']}
          style={[styles.modalContent, { backgroundColor: theme.colors.surface }]}
        >
          <ScrollView
            style={styles.sheetScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.contentContainer}
          >
            <SheetHeader
              title="Sign in with Google"
              subtitle="One secure step back to your finances."
              onClose={onClose}
            />

            <View style={styles.content}>
              <View
                style={[
                  styles.providerMark,
                  {
                    backgroundColor: theme.colors.surfaceVariant,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <MaterialCommunityIcons name="google" size={32} color="#4285F4" />
              </View>

              <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                You'll be redirected to Google's secure authentication page. After signing in with your Google account, you'll be automatically redirected back to Frugify.
              </Text>

              <View style={[styles.noteContainer, { backgroundColor: theme.colors.surfaceVariant }]}>
                <MaterialCommunityIcons
                  name="shield-check-outline"
                  size={21}
                  color={theme.colors.primary}
                />
                <Text style={[styles.brandNote, { color: theme.colors.textSecondary }]}>
                  Note: The authentication page will show "uvnkpcdjtrvlemvyslqg.supabase.co" - this is Frugify's secure authentication service.
                </Text>
              </View>

              <AppButton
                label={isLoading ? 'Opening browser…' : 'Continue with Google'}
                icon="google"
                variant="outline"
                onPress={handleOAuthFlow}
                disabled={isLoading}
                style={styles.authButton}
              />

              <View style={styles.securityCaption}>
                <MaterialCommunityIcons name="lock-outline" size={14} color={theme.colors.placeholder} />
                <Text style={[styles.securityCaptionText, { color: theme.colors.placeholder }]}>
                  Your password stays with Google.
                </Text>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '92%',
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
  },
  sheetScroll: {
    width: '100%',
    flexShrink: 1,
  },
  contentContainer: {
    paddingHorizontal: 22,
    paddingBottom: 22,
  },
  content: {
    alignItems: 'stretch',
  },
  providerMark: {
    width: 68,
    height: 68,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 18,
  },
  description: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    borderRadius: 18,
    padding: 14,
    marginTop: 24,
  },
  brandNote: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  authButton: {
    minHeight: 58,
    borderRadius: 18,
    marginTop: 22,
  },
  securityCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
  },
  securityCaptionText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
});
