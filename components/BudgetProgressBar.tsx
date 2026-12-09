import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { formatCurrency } from '../lib/formatters';

interface BudgetProgressBarProps {
  label: string;
  spent: number;
  budget: number;
  color?: string;
  icon?: string;
  compact?: boolean;
}

export default function BudgetProgressBar({ label, spent, budget, color, compact = false }: BudgetProgressBarProps) {
  const { theme } = useTheme();
  const rawProgress = budget > 0 ? spent / budget : 0;
  const progress = Math.min(Math.max(rawProgress, 0), 1);
  const isOverBudget = spent > budget;
  const remaining = budget - spent;
  const barColor = rawProgress >= 1
    ? theme.colors.danger
    : rawProgress >= 0.85
      ? theme.colors.warning
      : color || theme.colors.success;

  if (compact) {
    return (
      <View
        style={styles.compactContainer}
        accessible
        accessibilityLabel={`${label}. ${formatCurrency(spent)} spent of ${formatCurrency(budget)}`}
      >
        <View style={styles.compactHeader}>
          <Text style={[styles.compactLabel, { color: theme.colors.text }]} numberOfLines={1}>{label}</Text>
          <Text style={[styles.compactAmount, { color: isOverBudget ? theme.colors.danger : theme.colors.textSecondary }]}>
            {formatCurrency(spent)} <Text style={{ color: theme.colors.placeholder }}>/ {formatCurrency(budget)}</Text>
          </Text>
        </View>
        <View style={[styles.progressTrack, styles.compactTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
          <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: barColor }]} />
        </View>
      </View>
    );
  }

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`${label || 'Budget'}. ${Math.round(rawProgress * 100)} percent used. ${formatCurrency(Math.abs(remaining))} ${isOverBudget ? 'over budget' : 'remaining'}`}
    >
      <View style={styles.header}>
        <Text style={[styles.label, { color: theme.colors.text }]} numberOfLines={1}>{label}</Text>
        <View style={[styles.percentBadge, { backgroundColor: isOverBudget ? theme.colors.dangerSoft : theme.colors.surfaceVariant }]}>
          <Text style={[styles.percentage, { color: barColor }]}>{Math.round(rawProgress * 100)}%</Text>
        </View>
      </View>
      <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
        <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: barColor }]} />
      </View>
      <View style={styles.footer}>
        <Text style={[styles.spent, { color: theme.colors.textSecondary }]}>
          {formatCurrency(spent)} spent
        </Text>
        <Text style={[styles.remaining, { color: isOverBudget ? theme.colors.danger : theme.colors.textSecondary }]}>
          {isOverBudget ? `${formatCurrency(Math.abs(remaining))} over` : `${formatCurrency(remaining)} left`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 4,
  },
  header: {
    minHeight: 26,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 9,
    gap: 8,
  },
  label: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
    flex: 1,
  },
  percentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9,
  },
  percentage: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 9,
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    gap: 10,
  },
  spent: {
    fontSize: 12,
    lineHeight: 17,
  },
  remaining: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    textAlign: 'right',
  },
  compactContainer: {
    marginBottom: 2,
  },
  compactHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 9,
    gap: 10,
  },
  compactLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    flex: 1,
  },
  compactAmount: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  compactTrack: {
    height: 7,
    borderRadius: 4,
  },
});
