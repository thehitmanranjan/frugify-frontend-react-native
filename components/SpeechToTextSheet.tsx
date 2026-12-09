import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SpeechToTextMic from './SpeechToTextMic';
import { useCreateTransactionFromSpeech } from '../hooks/useCreateTransactionFromSpeech';
import { useTheme } from '../contexts/ThemeContext';
import { AppButton, ErrorBanner, SheetHeader } from './ui';

interface SpeechToTextSheetProps {
  isVisible: boolean;
  onClose: () => void;
}

export default function SpeechToTextSheet({ isVisible, onClose }: SpeechToTextSheetProps) {
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const createTransactionFromSpeech = useCreateTransactionFromSpeech();
  const { theme } = useTheme();

  const handleContinue = async () => {
    if (!transcript.trim()) return;
    setError('');
    try {
      await createTransactionFromSpeech.mutateAsync(transcript);
      setTranscript('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to process transaction.');
    }
  };

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaView
        edges={['top']}
        style={[styles.modalContainer, { backgroundColor: theme.colors.backdrop }]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          <SafeAreaView
            edges={['bottom']}
            style={[styles.sheetContainer, { backgroundColor: theme.colors.surface }]}
          >
            <ScrollView
              style={styles.sheetScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.contentContainer}
            >
              <SheetHeader
                title="Frugify Command"
                subtitle="Speak naturally. We’ll turn it into a transaction."
                onClose={onClose}
              />

              <View style={[styles.voiceCard, { backgroundColor: theme.colors.primaryContainer }]}>
                <Text style={[styles.voiceTitle, { color: theme.colors.onPrimaryContainer }]}>
                  Tell us what you spent
                </Text>
                <Text style={[styles.voiceDescription, { color: theme.colors.onPrimaryContainer }]}>
                  Include the amount, merchant, and category if you know them.
                </Text>
                <View style={styles.micContainer}>
                  <SpeechToTextMic
                    onTranscription={setTranscript}
                    size={30}
                    backgroundColor={theme.colors.primary}
                  />
                </View>
                <Text style={[styles.voiceHint, { color: theme.colors.onPrimaryContainer }]}>
                  Tap to start · tap again to stop
                </Text>
              </View>

              <View style={styles.transcriptLabelRow}>
                <Text style={[styles.transcriptLabel, { color: theme.colors.text }]}>Your command</Text>
                <Text style={[styles.editableLabel, { color: theme.colors.textSecondary }]}>Editable</Text>
              </View>
              <View
                style={[
                  styles.transcriptBox,
                  {
                    backgroundColor: theme.colors.surfaceVariant,
                    borderColor: theme.colors.outline,
                  },
                ]}
              >
                <TextInput
                  style={[styles.transcriptText, { color: theme.colors.text }]}
                  value={transcript}
                  onChangeText={setTranscript}
                  placeholder="For example: I spent ₹250 on a McVeggie burger at McDonald’s."
                  placeholderTextColor={theme.colors.placeholder}
                  selectionColor={theme.colors.primary}
                  multiline
                  editable
                  textAlignVertical="top"
                  accessibilityLabel="Transaction command"
                />
              </View>

              {!!error && <ErrorBanner message={error} style={styles.errorBanner} />}

              <AppButton
                label="Create transaction"
                icon="arrow-right"
                onPress={handleContinue}
                loading={createTransactionFromSpeech.isPending}
                disabled={!transcript.trim()}
                style={styles.continueButton}
              />
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '94%',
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
  voiceCard: {
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 22,
    alignItems: 'center',
  },
  voiceTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  voiceDescription: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    opacity: 0.82,
    maxWidth: 300,
  },
  micContainer: {
    minHeight: 74,
    marginTop: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceHint: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    opacity: 0.72,
  },
  transcriptLabelRow: {
    marginTop: 24,
    marginBottom: 9,
    marginHorizontal: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  transcriptLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  editableLabel: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  transcriptBox: {
    minHeight: 126,
    maxHeight: 190,
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  transcriptText: {
    flex: 1,
    minHeight: 96,
    maxHeight: 160,
    padding: 0,
    fontSize: 16,
    lineHeight: 23,
  },
  errorBanner: {
    marginTop: 16,
    marginBottom: 0,
  },
  continueButton: {
    marginTop: 20,
    borderRadius: 18,
  },
});
