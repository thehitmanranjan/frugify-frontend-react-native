import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format, isValid, parseISO } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../contexts/ThemeContext';
import { usePreviewImport, useApplyImport, PreviewTransaction } from '../hooks/useImportTransactions';
import { getClipboardContent, recognizeSharedImage } from '../lib/shareIntent';
import { AppButton, ErrorBanner, SheetHeader } from './ui';

interface ImportTransactionsSheetProps {
  isVisible: boolean;
  initialText?: string;
  onClose: () => void;
}

interface Draft extends PreviewTransaction {
  clientRef: string;
  selected: boolean;
  amountText: string;
  descriptionText: string;
}

const TYPE_LABEL: Record<string, string> = {
  create: 'New',
  edit: 'Edit',
  delete: 'Delete',
};

function formatDate(value?: string | null) {
  if (!value) return 'Today';
  const parsed = parseISO(value);
  return isValid(parsed) ? format(parsed, 'd MMM yyyy') : value;
}

export default function ImportTransactionsSheet({
  isVisible,
  initialText,
  onClose,
}: ImportTransactionsSheetProps) {
  const { theme } = useTheme();
  const preview = usePreviewImport();
  const apply = useApplyImport();

  const [text, setText] = useState('');
  const [stage, setStage] = useState<'input' | 'review'>('input');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [error, setError] = useState('');
  const [pasting, setPasting] = useState(false);
  const [readingImage, setReadingImage] = useState(false);

  useEffect(() => {
    if (!isVisible) return;
    setText(initialText || '');
    setStage('input');
    setDrafts([]);
    setError('');
  }, [isVisible, initialText]);

  const handlePaste = async () => {
    setError('');
    setPasting(true);
    try {
      const content = await getClipboardContent();

      if (!content) {
        setError('Clipboard is empty. Copy a payment message or screenshot first.');
        return;
      }

      if (content.type === 'text') {
        setText(content.text);
        return;
      }

      setReadingImage(true);
      const recognized = await recognizeSharedImage(content.imageUri);
      if (!recognized || !recognized.trim()) {
        setError('Could not read text from the clipboard image.');
        return;
      }
      setText(recognized);
    } finally {
      setReadingImage(false);
      setPasting(false);
    }
  };

  const handlePickScreenshot = async () => {
    setError('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Allow photo access to choose a screenshot.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: false,
        quality: 1,
      });

      if (result.canceled || !result.assets?.length) return;

      setReadingImage(true);
      const recognized = await recognizeSharedImage(result.assets[0].uri);
      if (!recognized || !recognized.trim()) {
        setError('Could not read text from that image.');
        return;
      }
      setText(recognized);
    } catch (err: any) {
      setError(err?.message || 'Could not open the image.');
    } finally {
      setReadingImage(false);
    }
  };

  const handleExtract = async () => {    const value = text.trim();
    if (value.length < 4) return;

    setError('');
    try {
      const result = await preview.mutateAsync(value);
      const items = (result.transactions || []).filter(
        item => item.transaction_type !== 'none'
      );

      if (!items.length) {
        setError('No transactions were found in that text.');
        return;
      }

      setDrafts(
        items.map(item => ({
          ...item,
          clientRef: uuidv4(),
          selected: item.valid,
          amountText:
            item.amount !== null && item.amount !== undefined ? String(item.amount) : '',
          descriptionText: item.description || '',
        }))
      );
      setStage('review');
    } catch (err: any) {
      setError(err?.message || 'Could not extract transactions.');
    }
  };

  const updateDraft = (index: number, changes: Partial<Draft>) => {
    setDrafts(previous =>
      previous.map((draft, draftIndex) =>
        draftIndex === index ? { ...draft, ...changes } : draft
      )
    );
  };

  const selectedDrafts = drafts.filter(draft => draft.selected && draft.valid);

  const handleSave = async () => {
    if (!selectedDrafts.length) return;

    const payload = selectedDrafts.map(draft => {
      const cleaned = draft.amountText.replace(/[^0-9.]/g, '');
      return {
        transaction_type: draft.transaction_type,
        amount: cleaned ? Number(cleaned) : null,
        transaction_date: draft.transaction_date,
        description: draft.descriptionText.trim() || draft.description,
        category_id: draft.category_id,
        category_name: draft.category_name,
        matched_transaction_id: draft.matched_transaction_id,
        client_ref: draft.clientRef,
      };
    });

    setError('');
    try {
      const result = await apply.mutateAsync(payload);
      const applied = (result.results || []).filter(entry =>
        ['created', 'updated', 'deleted'].includes(entry.status)
      );

      if (!applied.length) {
        const failure = (result.results || []).find(entry => entry.error);
        setError(failure?.error || 'Could not save the transactions.');
        return;
      }

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not save the transactions.');
    }
  };

  const busy = preview.isPending || apply.isPending;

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
        style={[styles.modal, { backgroundColor: theme.colors.backdrop }]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboard}
        >
          <SafeAreaView
            edges={['bottom']}
            style={[styles.sheet, { backgroundColor: theme.colors.surface }]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.content}
            >
              <SheetHeader
                title={stage === 'review' ? 'Review import' : 'Import transactions'}
                subtitle={
                  stage === 'review'
                    ? 'Uncheck anything you do not want to save.'
                    : 'Paste a payment message, or share a screenshot to Frugify.'
                }
                onClose={onClose}
              />

              {stage === 'input' ? (
                <>
                  <View
                    style={[
                      styles.textBox,
                      { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border },
                    ]}
                  >
                    <TextInput
                      style={[styles.textInput, { color: theme.colors.text }]}
                      value={text}
                      onChangeText={setText}
                      placeholder="Paste an SMS here, or copy a screenshot and tap Paste — we’ll read it for you."
                      placeholderTextColor={theme.colors.placeholder}
                      selectionColor={theme.colors.primary}
                      multiline
                      editable={!busy}
                      textAlignVertical="top"
                      accessibilityLabel="Transaction text"
                    />
                    {!!text && (
                      <Pressable
                        onPress={() => setText('')}
                        style={styles.clearButton}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Clear text"
                      >
                        <MaterialCommunityIcons
                          name="close-circle"
                          size={18}
                          color={theme.colors.textSecondary}
                        />
                      </Pressable>
                    )}
                  </View>

                  <View style={styles.hintRow}>
                    <MaterialCommunityIcons
                      name="image-outline"
                      size={15}
                      color={theme.colors.textSecondary}
                    />
                    <Text style={[styles.hintText, { color: theme.colors.textSecondary }]}>
                      Paste text, or tap Screenshot to pick an image from your gallery.
                    </Text>
                  </View>

                  {!!error && <ErrorBanner message={error} style={styles.error} />}

                  <View style={styles.actions}>
                    <AppButton
                      label="Paste"
                      icon="content-paste"
                      variant="secondary"
                      onPress={handlePaste}
                      loading={pasting}
                      disabled={busy || readingImage}
                      style={styles.pasteButton}
                    />
                    <AppButton
                      label={readingImage ? 'Reading image…' : 'Screenshot'}
                      icon="image-outline"
                      variant="secondary"
                      onPress={handlePickScreenshot}
                      loading={readingImage}
                      disabled={busy || readingImage}
                      style={styles.screenshotButton}
                    />
                  </View>
                  <AppButton
                    label="Extract transactions"
                    icon="arrow-right"
                    onPress={handleExtract}
                    loading={preview.isPending}
                    disabled={text.trim().length < 4 || busy}
                    style={styles.extractButton}
                  />
                </>
              ) : (
                <>
                  <View style={styles.summaryRow}>
                    <MaterialCommunityIcons
                      name="playlist-check"
                      size={21}
                      color={theme.colors.primary}
                    />
                    <Text style={[styles.summaryText, { color: theme.colors.textSecondary }]}>
                      Found {drafts.length} · {selectedDrafts.length} selected
                    </Text>
                  </View>

                  {drafts.map((draft, index) => {
                    const isDelete = draft.transaction_type === 'delete';
                    const badgeColor =
                      draft.transaction_type === 'delete'
                        ? theme.colors.danger
                        : draft.transaction_type === 'edit'
                          ? theme.colors.textSecondary
                          : theme.colors.primary;

                    return (
                      <View
                        key={draft.clientRef}
                        style={[
                          styles.card,
                          {
                            backgroundColor: theme.colors.surfaceVariant,
                            borderColor: draft.selected ? theme.colors.primary : theme.colors.border,
                            opacity: draft.selected ? 1 : 0.55,
                          },
                        ]}
                      >
                        <Pressable
                          style={styles.cardHeader}
                          onPress={() =>
                            draft.valid && updateDraft(index, { selected: !draft.selected })
                          }
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: draft.selected, disabled: !draft.valid }}
                        >
                          <MaterialCommunityIcons
                            name={draft.selected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                            size={22}
                            color={draft.selected ? theme.colors.primary : theme.colors.placeholder}
                          />
                          <View style={[styles.badge, { borderColor: badgeColor }]}>
                            <Text style={[styles.badgeText, { color: badgeColor }]}>
                              {TYPE_LABEL[draft.transaction_type] || 'New'}
                            </Text>
                          </View>
                          <TextInput
                            style={[styles.descriptionInput, { color: theme.colors.text }]}
                            value={draft.descriptionText}
                            onChangeText={value => updateDraft(index, { descriptionText: value })}
                            placeholder="Merchant or note"
                            placeholderTextColor={theme.colors.placeholder}
                            selectionColor={theme.colors.primary}
                            editable={!busy && draft.valid}
                            accessibilityLabel="Transaction description"
                          />
                        </Pressable>

                        <View style={styles.cardMeta}>
                          {!isDelete && (
                            <View style={[styles.amountShell, { borderColor: theme.colors.outline }]}>
                              <Text style={[styles.currency, { color: theme.colors.textSecondary }]}>₹</Text>
                              <TextInput
                                style={[styles.amountInput, { color: theme.colors.text }]}
                                value={draft.amountText}
                                onChangeText={value => updateDraft(index, { amountText: value })}
                                keyboardType="decimal-pad"
                                placeholder="0"
                                placeholderTextColor={theme.colors.placeholder}
                                selectionColor={theme.colors.primary}
                                editable={!busy && draft.valid}
                                accessibilityLabel="Transaction amount"
                              />
                            </View>
                          )}
                          <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>
                            {formatDate(draft.transaction_date)}
                          </Text>
                          <Text style={[styles.metaText, styles.categoryText, { color: theme.colors.textSecondary }]}>
                            {draft.category_name || '—'}
                          </Text>
                        </View>

                        {!draft.valid && !!draft.error && (
                          <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                            {draft.error}
                          </Text>
                        )}
                      </View>
                    );
                  })}

                  {!!error && <ErrorBanner message={error} style={styles.error} />}

                  <View style={styles.reviewActions}>
                    <Pressable
                      onPress={() => {
                        setError('');
                        setStage('input');
                      }}
                      hitSlop={8}
                      style={({ pressed }) => pressed && styles.pressed}
                      accessibilityRole="button"
                      accessibilityLabel="Back to text"
                    >
                      <Text style={[styles.backText, { color: theme.colors.primary }]}>Back</Text>
                    </Pressable>
                    <AppButton
                      label={`Save ${selectedDrafts.length} transaction${selectedDrafts.length === 1 ? '' : 's'}`}
                      icon="check"
                      onPress={handleSave}
                      loading={apply.isPending}
                      disabled={!selectedDrafts.length || busy}
                      style={styles.saveButton}
                    />
                  </View>
                </>
              )}
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1 },
  keyboard: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '94%',
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
  },
  content: {
    paddingHorizontal: 22,
    paddingBottom: 22,
  },
  textBox: {
    minHeight: 170,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  textInput: {
    minHeight: 144,
    padding: 0,
    fontSize: 15,
    lineHeight: 22,
  },
  clearButton: {
    position: 'absolute',
    top: 10,
    right: 10,
  },
  hintRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: 2,
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  error: { marginTop: 14 },
  actions: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 10,
  },
  pasteButton: { flex: 1 },
  screenshotButton: { flex: 1 },
  extractButton: { marginTop: 10 },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  descriptionInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 0,
    paddingVertical: 4,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  cardMeta: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 30,
  },
  amountShell: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 9,
    minWidth: 104,
  },
  currency: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  amountInput: {
    flex: 1,
    minWidth: 60,
    paddingVertical: 6,
    paddingHorizontal: 4,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  categoryText: {
    flex: 1,
    textAlign: 'right',
  },
  errorText: {
    marginTop: 6,
    paddingLeft: 30,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  reviewActions: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  backText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  saveButton: { flex: 1 },
  pressed: { opacity: 0.7 },
});
