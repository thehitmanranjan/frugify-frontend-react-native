import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useInsightsQuery } from '../hooks/useInsightsQuery';
import { useTheme } from '../contexts/ThemeContext';
import SpeechToTextMic from './SpeechToTextMic';
import AISparkleIcon from './AISparkleIcon';
import { ErrorBanner, SheetHeader } from './ui';

interface InsightsSheetProps {
  isVisible: boolean;
  onClose: () => void;
}

interface Message {
  role: 'user' | 'ai';
  text: string;
}

const PROMPT_SUGGESTIONS = [
  'Where did I spend most this month?',
  'How can I save more next month?',
  'Show my recent spending trends',
];

function TypingDots({ color }: { color: string }) {
  const dot1 = useRef(new Animated.Value(0.25)).current;
  const dot2 = useRef(new Animated.Value(0.25)).current;
  const dot3 = useRef(new Animated.Value(0.25)).current;

  useEffect(() => {
    const animations = [dot1, dot2, dot3].map((dot, index) => {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(dot, {
            toValue: 1,
            duration: 300,
            delay: index * 150,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0.25,
            duration: 300,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
      return animation;
    });

    return () => animations.forEach(animation => animation.stop());
  }, [dot1, dot2, dot3]);

  return (
    <View style={styles.typingDots}>
      {[dot1, dot2, dot3].map((dot, index) => (
        <Animated.View
          key={index}
          style={[styles.typingDot, { backgroundColor: color, opacity: dot }]}
        />
      ))}
    </View>
  );
}

export default function InsightsSheet({ isVisible, onClose }: InsightsSheetProps) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const insightsMutation = useInsightsQuery();
  const { theme } = useTheme();
  const listRef = useRef<FlatList<Message>>(null);

  const handleSend = async () => {
    const transcript = input.trim();
    if (!transcript) return;
    setError('');
    setMessages(prev => [...prev, { role: 'user', text: transcript }]);
    setInput('');
    setIsTyping(true);
    insightsMutation.mutate(transcript, {
      onSuccess: (data: any) => {
        setMessages(prev => [
          ...prev,
          { role: 'ai', text: data.answer || data.response || JSON.stringify(data) },
        ]);
        setIsTyping(false);
      },
      onError: (err: any) => {
        setMessages(prev => [
          ...prev,
          { role: 'ai', text: err.message || 'Failed to fetch insights.' },
        ]);
        setIsTyping(false);
      },
    });
  };

  const handleMicTranscription = (text: string) => {
    setInput(text);
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';

    return (
      <View style={[styles.messageRow, isUser && styles.userMessageRow]}>
        <View
          style={[
            styles.avatarCircle,
            { backgroundColor: isUser ? theme.colors.primary : theme.colors.primaryContainer },
          ]}
          accessible={false}
        >
          {isUser ? (
            <MaterialCommunityIcons name="account" size={19} color={theme.colors.onPrimary} />
          ) : (
            <AISparkleIcon size={19} color={theme.colors.primary} />
          )}
        </View>
        <View style={styles.messageContainer}>
          <View
            style={[
              styles.bubble,
              isUser
                ? { backgroundColor: theme.colors.primary, borderTopRightRadius: 7 }
                : {
                    backgroundColor: theme.colors.surfaceVariant,
                    borderColor: theme.colors.border,
                    borderTopLeftRadius: 7,
                  },
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                { color: isUser ? theme.colors.onPrimary : theme.colors.text },
              ]}
              selectable
              accessibilityLabel={`${isUser ? 'You' : 'Frugify Insights'}: ${item.text}`}
            >
              {item.text}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const displayedMessages: Message[] = isTyping
    ? [...messages, { role: 'ai', text: '' }]
    : messages;

  const emptyConversation = (
    <View style={styles.emptyState}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.colors.primaryContainer }]}>
        <AISparkleIcon size={36} color={theme.colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
        Your money, in conversation
      </Text>
      <Text style={[styles.emptyDescription, { color: theme.colors.textSecondary }]}>
        Ask about your spending, budgets, or simple ways to save. Start with a question below.
      </Text>
      <View style={styles.suggestions}>
        {PROMPT_SUGGESTIONS.map(prompt => (
          <Pressable
            key={prompt}
            onPress={() => setInput(prompt)}
            accessibilityRole="button"
            accessibilityLabel={`Use suggestion: ${prompt}`}
            style={({ pressed }) => [
              styles.suggestion,
              {
                backgroundColor: theme.colors.surfaceVariant,
                borderColor: theme.colors.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.suggestionText, { color: theme.colors.text }]}>{prompt}</Text>
            <MaterialCommunityIcons name="arrow-top-right" size={18} color={theme.colors.primary} />
          </Pressable>
        ))}
      </View>
    </View>
  );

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
            <SheetHeader
              title="Frugify Insights"
              subtitle="A clearer view of your financial habits."
              onClose={onClose}
            />

            <View style={styles.chatListWrapper}>
              <FlatList
                ref={listRef}
                data={displayedMessages}
                renderItem={({ item, index }) => {
                  if (isTyping && index === messages.length) {
                    return (
                      <View style={styles.messageRow}>
                        <View
                          style={[styles.avatarCircle, { backgroundColor: theme.colors.primaryContainer }]}
                          accessible={false}
                        >
                          <AISparkleIcon size={19} color={theme.colors.primary} />
                        </View>
                        <View style={styles.messageContainer}>
                          <View
                            style={[
                              styles.bubble,
                              styles.typingBubble,
                              {
                                backgroundColor: theme.colors.surfaceVariant,
                                borderColor: theme.colors.border,
                                borderTopLeftRadius: 7,
                              },
                            ]}
                            accessibilityLabel="Frugify Insights is thinking"
                            accessibilityLiveRegion="polite"
                          >
                            <TypingDots color={theme.colors.textSecondary} />
                          </View>
                        </View>
                      </View>
                    );
                  }
                  return renderMessage({ item });
                }}
                keyExtractor={(_, index) => index.toString()}
                ListEmptyComponent={emptyConversation}
                contentContainerStyle={[
                  styles.chatContent,
                  displayedMessages.length === 0 ? styles.emptyChatContent : styles.conversationContent,
                ]}
                style={styles.chatList}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                onContentSizeChange={() => {
                  if (displayedMessages.length > 0) {
                    listRef.current?.scrollToEnd({ animated: true });
                  }
                }}
              />
            </View>

            {!!error && <ErrorBanner message={error} style={styles.errorBanner} />}

            <View
              style={[
                styles.composer,
                {
                  backgroundColor: theme.colors.surfaceVariant,
                  borderColor: theme.colors.outline,
                },
              ]}
            >
              <SpeechToTextMic
                onTranscription={handleMicTranscription}
                size={20}
                backgroundColor={theme.colors.primary}
              />
              <TextInput
                style={[styles.inputText, { color: theme.colors.text }]}
                value={input}
                onChangeText={setInput}
                placeholder="Ask about your money…"
                placeholderTextColor={theme.colors.placeholder}
                selectionColor={theme.colors.primary}
                multiline
                editable={!insightsMutation.isPending}
                onSubmitEditing={handleSend}
                blurOnSubmit={false}
                returnKeyType="send"
                accessibilityLabel="Ask Frugify Insights"
              />
              <Pressable
                style={({ pressed }) => [
                  styles.sendButton,
                  { backgroundColor: theme.colors.primary },
                  (insightsMutation.isPending || !input.trim()) && styles.sendButtonDisabled,
                  pressed && !insightsMutation.isPending && !!input.trim() && styles.pressed,
                ]}
                onPress={handleSend}
                disabled={insightsMutation.isPending || !input.trim()}
                accessibilityRole="button"
                accessibilityLabel="Send question"
                accessibilityState={{ disabled: insightsMutation.isPending || !input.trim() }}
              >
                {insightsMutation.isPending ? (
                  <ActivityIndicator size="small" color={theme.colors.onPrimary} />
                ) : (
                  <MaterialCommunityIcons name="arrow-up" size={22} color={theme.colors.onPrimary} />
                )}
              </Pressable>
            </View>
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
    maxWidth: 720,
    height: '94%',
    maxHeight: 940,
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  chatListWrapper: {
    flex: 1,
    minHeight: 0,
  },
  chatList: {
    flex: 1,
    minHeight: 0,
  },
  chatContent: {
    flexGrow: 1,
    paddingBottom: 18,
  },
  conversationContent: {
    justifyContent: 'flex-end',
    paddingTop: 4,
  },
  emptyChatContent: {
    justifyContent: 'center',
  },
  emptyState: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 20,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  emptyDescription: {
    marginTop: 8,
    maxWidth: 350,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  suggestions: {
    width: '100%',
    gap: 9,
    marginTop: 24,
  },
  suggestion: {
    minHeight: 48,
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  suggestionText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  messageRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginVertical: 5,
  },
  userMessageRow: {
    flexDirection: 'row-reverse',
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  messageContainer: {
    maxWidth: '82%',
    flexShrink: 1,
  },
  bubble: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingVertical: 11,
    paddingHorizontal: 15,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
  },
  typingBubble: {
    minWidth: 72,
    minHeight: 44,
    justifyContent: 'center',
  },
  typingDots: {
    height: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  errorBanner: {
    marginTop: 0,
    marginBottom: 12,
  },
  composer: {
    minHeight: 64,
    marginTop: 10,
    marginBottom: 12,
    borderRadius: 24,
    borderWidth: 1,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  inputText: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    maxHeight: 108,
    paddingHorizontal: 9,
    paddingTop: 13,
    paddingBottom: 12,
    fontSize: 15,
    lineHeight: 21,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sendButtonDisabled: {
    opacity: 0.38,
  },
  pressed: {
    opacity: 0.68,
    transform: [{ scale: 0.98 }],
  },
});
