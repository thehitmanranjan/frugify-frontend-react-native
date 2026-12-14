import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';
import { AppButton } from './ui';

interface CalculatorSheetProps {
  isVisible: boolean;
  initialValue?: string;
  onClose: () => void;
  onApply: (value: string) => void;
}

const OPERATORS = ['+', '−', '×', '÷'];

const KEY_ROWS: string[][] = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['.', '0', '⌫', '+'],
];

function evaluateExpression(raw: string): number | null {
  const input = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s/g, '');

  if (!input) return null;

  let index = 0;
  const peek = () => input[index];

  const parseNumber = (): number | null => {
    const start = index;
    while (index < input.length && /[0-9.]/.test(input[index])) index++;
    if (start === index) return null;
    const value = Number(input.slice(start, index));
    return Number.isFinite(value) ? value : null;
  };

  const parseFactor = (): number | null => {
    if (peek() === '-') {
      index++;
      const value = parseFactor();
      return value === null ? null : -value;
    }
    if (peek() === '+') {
      index++;
      return parseFactor();
    }
    return parseNumber();
  };

  const parseTerm = (): number | null => {
    let value = parseFactor();
    if (value === null) return null;
    while (peek() === '*' || peek() === '/') {
      const operator = input[index++];
      const right = parseFactor();
      if (right === null) return null;
      if (operator === '/' && right === 0) return null;
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };

  const parseExpression = (): number | null => {
    let value = parseTerm();
    if (value === null) return null;
    while (peek() === '+' || peek() === '-') {
      const operator = input[index++];
      const right = parseTerm();
      if (right === null) return null;
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const value = parseExpression();
  if (value === null || index !== input.length || !Number.isFinite(value)) {
    return null;
  }
  return Math.round(value * 100) / 100;
}

function formatAmount(value: number) {
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function CalculatorSheet({
  isVisible,
  initialValue,
  onClose,
  onApply,
}: CalculatorSheetProps) {
  const { theme } = useTheme();
  const [expression, setExpression] = useState('');
  const [result, setResult] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isVisible) return;
    const cleaned = (initialValue || '').replace(/[^0-9.]/g, '');
    setExpression(cleaned);
    setResult(null);
    setError('');
  }, [isVisible, initialValue]);

  const handleKey = (key: string) => {
    setError('');

    if (key === 'C') {
      setExpression('');
      setResult(null);
      return;
    }

    if (key === '⌫') {
      setExpression(previous => previous.slice(0, -1));
      setResult(null);
      return;
    }

    if (key === '=') {
      const value = evaluateExpression(expression);
      if (value === null) {
        setResult(null);
        setError('Check the expression');
      } else {
        setResult(value);
      }
      return;
    }

    setResult(null);
    setExpression(previous => {
      if (OPERATORS.includes(key)) {
        if (!previous) return previous;
        if (OPERATORS.includes(previous.slice(-1))) {
          return previous.slice(0, -1) + key;
        }
        return previous + key;
      }

      if (key === '.') {
        const lastNumber = previous.split(/[+−×÷]/).pop() || '';
        if (lastNumber.includes('.')) return previous;
        return `${previous || '0'}.`;
      }

      return previous === '0' ? key : previous + key;
    });
  };

  const apply = () => {
    const value = result ?? evaluateExpression(expression);
    if (value === null || value <= 0) {
      setError('Enter an amount greater than zero');
      return;
    }
    onApply(String(value));
    onClose();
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
        style={[styles.backdrop, { backgroundColor: theme.colors.backdrop }]}
      >
        <View style={styles.sheetWrap}>
          <SafeAreaView
            edges={['bottom']}
            style={[styles.sheet, { backgroundColor: theme.colors.surface }]}
          >
            <View style={styles.header}>
              <Text style={[styles.title, { color: theme.colors.text }]}>Calculator</Text>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close calculator"
              >
                <MaterialCommunityIcons name="close" size={22} color={theme.colors.textSecondary} />
              </Pressable>
            </View>

            <View style={[styles.display, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Text
                numberOfLines={2}
                adjustsFontSizeToFit
                style={[styles.expression, { color: theme.colors.text }]}
              >
                {expression || '0'}
              </Text>
              <Text
                style={[
                  styles.result,
                  { color: error ? theme.colors.danger : theme.colors.textSecondary },
                ]}
              >
                {error || (result !== null ? `= ₹${formatAmount(result)}` : ' ')}
              </Text>
            </View>

            <View style={styles.pad}>
              {KEY_ROWS.map(row => (
                <View key={row.join('')} style={styles.keyRow}>
                  {row.map(key => {
                    const isOperator = OPERATORS.includes(key);
                    return (
                      <Pressable
                        key={key}
                        onPress={() => handleKey(key)}
                        style={({ pressed }) => [
                          styles.key,
                          {
                            backgroundColor: isOperator
                              ? theme.colors.primaryContainer
                              : theme.colors.surfaceVariant,
                          },
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={key === '⌫' ? 'Backspace' : key}
                      >
                        <Text
                          style={[
                            styles.keyText,
                            {
                              color: isOperator
                                ? theme.colors.primary
                                : key === '⌫'
                                  ? theme.colors.textSecondary
                                  : theme.colors.text,
                            },
                          ]}
                        >
                          {key}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}

              <View style={styles.keyRow}>
                <Pressable
                  onPress={() => handleKey('C')}
                  style={({ pressed }) => [
                    styles.key,
                    styles.wideKey,
                    { backgroundColor: theme.colors.surfaceVariant },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Clear"
                >
                  <Text style={[styles.keyText, { color: theme.colors.textSecondary }]}>C</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleKey('=')}
                  style={({ pressed }) => [
                    styles.key,
                    styles.wideKey,
                    { backgroundColor: theme.colors.primary },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Equals"
                >
                  <Text style={[styles.keyText, { color: theme.colors.onPrimary }]}>=</Text>
                </Pressable>
              </View>
            </View>

            <AppButton
              label={result !== null ? `Use ₹${formatAmount(result)}` : 'Use amount'}
              icon="check"
              onPress={apply}
              style={styles.applyButton}
            />
          </SafeAreaView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  display: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  expression: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.8,
    textAlign: 'right',
  },
  result: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    textAlign: 'right',
  },
  pad: {
    gap: 8,
  },
  keyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  key: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wideKey: {
    flex: 2,
  },
  keyText: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700',
  },
  applyButton: {
    marginTop: 12,
  },
  pressed: {
    opacity: 0.65,
  },
});
