import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TimeRange } from '../lib/date-utils';
import { useDate } from '../contexts/DateContext';
import { useTheme } from '../contexts/ThemeContext';

export default function TimeRangeSelector({ style }: { style?: any }) {
  const { timeRange, setTimeRange } = useDate();
  const { theme } = useTheme();
  const ranges: { key: TimeRange; label: string }[] = [
    { key: 'day', label: 'Day' },
    { key: 'week', label: 'Week' },
    { key: 'month', label: 'Month' },
    { key: 'year', label: 'Year' },
  ];

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.container, style, { backgroundColor: theme.colors.surfaceVariant }]}
    >
      {ranges.map((range) => {
        const active = timeRange === range.key;
        return (
          <Pressable
            key={range.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Show ${range.label.toLowerCase()} summary`}
            style={({ pressed }) => [
              styles.rangeButton,
              active && [styles.activeRangeButton, { backgroundColor: theme.colors.surface, shadowColor: theme.colors.text }],
              pressed && !active && styles.pressed,
            ]}
            onPress={() => setTimeRange(range.key)}
          >
            <Text
              style={[
                styles.rangeText,
                { color: active ? theme.colors.primary : theme.colors.textSecondary },
                active && styles.activeRangeText,
              ]}
            >
              {range.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 5,
    borderRadius: 17,
  },
  rangeButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeRangeButton: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 5,
    elevation: 2,
  },
  rangeText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  activeRangeText: {
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.55,
  },
});
