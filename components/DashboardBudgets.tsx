import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../contexts/ThemeContext';
import { useDate } from '../contexts/DateContext';
import { useLocalBudgets } from '../hooks/useBudgets';
import { useCombinedSummary } from '../hooks/useCombinedTransactions';
import { getProRataBudget, getQueryTimeFormat } from '../lib/date-utils';
import { formatCurrency } from '../lib/formatters';
import BudgetProgressBar from './BudgetProgressBar';
import { RootStackParamList } from '../App';

export default function DashboardBudgets() {
  const { theme } = useTheme();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const { timeRange, startDate, endDate } = useDate();
  const month = startDate.getMonth() + 1;
  const year = startDate.getFullYear();
  const { data: budgets, isLoading } = useLocalBudgets(month, year);
  const { data: summary } = useCombinedSummary(timeRange, getQueryTimeFormat(startDate), getQueryTimeFormat(endDate));
  const { data: monthlySummary } = useCombinedSummary(
    'month',
    getQueryTimeFormat(new Date(year, month - 1, 1)),
    getQueryTimeFormat(new Date(year, month, 0))
  );

  const overallBudget = useMemo(() => {
    const overall = budgets?.find((budget) => budget.categoryId === null);
    if (!overall) return null;
    return {
      ...overall,
      amount: getProRataBudget(
        overall.amount,
        timeRange,
        startDate,
        monthlySummary?.expense || 0,
        summary?.expense || 0
      ),
    };
  }, [budgets, timeRange, startDate, monthlySummary, summary]);

  if (isLoading || !overallBudget) return null;

  const spent = summary?.expense || 0;
  const remaining = overallBudget.amount - spent;
  const periodLabel = timeRange === 'day' ? 'Daily budget' : timeRange === 'week' ? 'Weekly budget' : timeRange === 'year' ? 'Yearly budget' : 'Monthly budget';

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: theme.colors.primaryContainer }]}>
          <MaterialCommunityIcons name="target" size={19} color={theme.colors.primary} />
        </View>
        <View style={styles.titleCopy}>
          <Text style={[styles.title, { color: theme.colors.text }]}>Budget health</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>{periodLabel}</Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Budget')}
          hitSlop={8}
          style={({ pressed }) => [styles.manageButton, pressed && styles.pressed]}
        >
          <Text style={[styles.manageText, { color: theme.colors.primary }]}>Details</Text>
          <MaterialCommunityIcons name="chevron-right" size={17} color={theme.colors.primary} />
        </Pressable>
      </View>
      <BudgetProgressBar label="Spending pace" spent={spent} budget={overallBudget.amount} compact />
      <View style={[styles.footer, { borderTopColor: theme.colors.border }]}>
        <MaterialCommunityIcons
          name={remaining >= 0 ? 'check-circle-outline' : 'alert-circle-outline'}
          size={15}
          color={remaining >= 0 ? theme.colors.success : theme.colors.danger}
        />
        <Text style={[styles.footerText, { color: remaining >= 0 ? theme.colors.success : theme.colors.danger }]}>
          {remaining >= 0 ? `${formatCurrency(remaining)} still available` : `${formatCurrency(Math.abs(remaining))} above your plan`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
    marginBottom: 22,
    padding: 17,
    borderRadius: 22,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
  },
  icon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  titleCopy: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 1,
  },
  manageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
  },
  manageText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    borderTopWidth: 1,
    marginTop: 15,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
