import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Circle, Svg } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useCombinedSummary } from '../hooks/useCombinedTransactions';
import { useDate } from '../contexts/DateContext';
import { getProRataBudget, getQueryTimeFormat } from '../lib/date-utils';
import { formatCurrency } from '../lib/formatters';
import { useTheme } from '../contexts/ThemeContext';
import { useLocalBudgets } from '../hooks/useBudgets';
import { useSettings } from '../contexts/SettingsContext';
import { RootStackParamList } from '../App';

const RING_SIZE = 106;
const STROKE_WIDTH = 9;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function BudgetSummary() {
  const { timeRange, startDate, endDate } = useDate();
  const { theme } = useTheme();
  const { trackIncomeEnabled } = useSettings();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const startDateStr = getQueryTimeFormat(startDate);
  const endDateStr = getQueryTimeFormat(endDate);
  const { data: summary, isLoading, isError } = useCombinedSummary(timeRange, startDateStr, endDateStr);

  const month = startDate.getMonth() + 1;
  const year = startDate.getFullYear();
  const { data: budgets } = useLocalBudgets(month, year);
  const monthStartStr = getQueryTimeFormat(new Date(year, month - 1, 1));
  const monthEndStr = getQueryTimeFormat(new Date(year, month, 0));
  const { data: monthlySummary } = useCombinedSummary('month', monthStartStr, monthEndStr);

  if (isLoading) {
    return (
      <View style={[styles.hero, styles.loadingHero, { backgroundColor: theme.colors.hero }]}>
        <ActivityIndicator color={theme.colors.heroAccent} />
        <Text style={[styles.loadingText, { color: theme.colors.heroMuted }]}>Bringing your money into focus…</Text>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.errorCard, { backgroundColor: theme.colors.dangerSoft, borderColor: theme.colors.danger }]}>
        <MaterialCommunityIcons name="cloud-alert" size={28} color={theme.colors.danger} />
        <View style={styles.errorCopy}>
          <Text style={[styles.errorTitle, { color: theme.colors.text }]}>Summary unavailable</Text>
          <Text style={[styles.errorText, { color: theme.colors.textSecondary }]}>Your saved activity is still here. Check your connection and sync again.</Text>
        </View>
      </View>
    );
  }

  const income = summary?.income || 0;
  const expense = summary?.expense || 0;
  const overallBudget = budgets?.find((budget) => budget.categoryId === null);
  const computedBudget = overallBudget
    ? getProRataBudget(overallBudget.amount, timeRange, startDate, monthlySummary?.expense || 0, expense)
    : 0;
  const balance = overallBudget
    ? computedBudget - expense
    : trackIncomeEnabled
      ? income - expense
      : expense;
  const progressBase = overallBudget ? computedBudget : income;
  const rawProgress = progressBase > 0 ? expense / progressBase : expense > 0 ? 1 : 0;
  const progress = Math.max(0, Math.min(rawProgress, 1));
  const spentPercentage = Math.round(rawProgress * 100);
  const periodLabels = { day: 'TODAY', week: 'THIS WEEK', month: 'THIS MONTH', year: 'THIS YEAR' };

  return (
    <View style={styles.wrapper}>
      <View style={[styles.hero, { backgroundColor: theme.colors.hero, shadowColor: theme.colors.hero }]}>
        <View style={[styles.heroOrb, { backgroundColor: theme.colors.heroAccent }]} />
        <View style={[styles.heroRing, { borderColor: theme.colors.heroAccent }]} />
        <View style={styles.heroTopRow}>
          <View style={styles.periodRow}>
            <View style={[styles.liveDot, { backgroundColor: theme.colors.heroAccent }]} />
            <Text style={[styles.periodLabel, { color: theme.colors.heroAccent }]}>{periodLabels[timeRange]}</Text>
          </View>
          <Pressable
            onPress={() => navigation.navigate('Budget')}
            accessibilityRole="button"
            accessibilityLabel={overallBudget ? 'Manage budget' : 'Set up budget'}
            style={({ pressed }) => [styles.manageButton, pressed && styles.pressed]}
          >
            <Text style={[styles.manageText, { color: theme.colors.heroText }]}>{overallBudget ? 'Manage' : 'Set budget'}</Text>
            <MaterialCommunityIcons name="arrow-top-right" size={15} color={theme.colors.heroText} />
          </Pressable>
        </View>

        <View style={styles.balanceRow}>
          <View style={styles.balanceCopy}>
            <Text style={[styles.balanceLabel, { color: theme.colors.heroMuted }]}>
              {overallBudget
                ? 'Available to spend'
                : trackIncomeEnabled
                  ? 'Net balance'
                  : 'Spent this period'}
            </Text>
            <Text
              style={[styles.balanceValue, { color: balance < 0 ? '#FFC0C3' : theme.colors.heroText }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {formatCurrency(balance)}
            </Text>
            <Text style={[styles.balanceHint, { color: theme.colors.heroMuted }]} numberOfLines={2}>
              {overallBudget
                ? `${formatCurrency(expense)} spent of ${formatCurrency(computedBudget)}`
                : trackIncomeEnabled
                  ? 'Income minus expenses for this period'
                  : 'Total expenses for this period'}
            </Text>
          </View>

          <View style={styles.ringWrap}>
            <Svg width={RING_SIZE} height={RING_SIZE}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                stroke="rgba(255,255,255,0.13)"
                strokeWidth={STROKE_WIDTH}
                fill="transparent"
              />
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                stroke={rawProgress >= 1 ? '#FFC0C3' : theme.colors.heroAccent}
                strokeWidth={STROKE_WIDTH}
                strokeLinecap="round"
                fill="transparent"
                strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
                rotation="-90"
                origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
              />
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={[styles.ringValue, { color: theme.colors.heroText }]}>{spentPercentage}%</Text>
              <Text style={[styles.ringLabel, { color: theme.colors.heroMuted }]}>spent</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          {trackIncomeEnabled && (
            <View style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: 'rgba(196,236,174,0.13)' }]}>
                <MaterialCommunityIcons name="arrow-down-left" size={18} color={theme.colors.heroAccent} />
              </View>
              <View style={styles.statCopy}>
                <Text style={[styles.statLabel, { color: theme.colors.heroMuted }]}>Money in</Text>
                <Text style={[styles.statValue, { color: theme.colors.heroText }]} numberOfLines={1} adjustsFontSizeToFit>
                  {formatCurrency(income)}
                </Text>
              </View>
            </View>
          )}
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: 'rgba(255,192,195,0.12)' }]}>
              <MaterialCommunityIcons name="arrow-up-right" size={18} color="#FFC0C3" />
            </View>
            <View style={styles.statCopy}>
              <Text style={[styles.statLabel, { color: theme.colors.heroMuted }]}>Money out</Text>
              <Text style={[styles.statValue, { color: theme.colors.heroText }]} numberOfLines={1} adjustsFontSizeToFit>
                {formatCurrency(expense)}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 20,
    marginBottom: 16,
  },
  hero: {
    borderRadius: 28,
    padding: 21,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.17,
    shadowRadius: 22,
    elevation: 6,
  },
  loadingHero: {
    minHeight: 250,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
  },
  loadingText: {
    fontSize: 13,
    marginTop: 14,
  },
  heroOrb: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    right: -105,
    top: -65,
    opacity: 0.07,
  },
  heroRing: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    left: -65,
    bottom: 35,
    borderWidth: 1,
    opacity: 0.09,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  periodLabel: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  manageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  manageText: {
    fontSize: 11,
    fontWeight: '700',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  balanceCopy: {
    flex: 1,
  },
  balanceLabel: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
    marginBottom: 5,
  },
  balanceValue: {
    fontSize: 35,
    lineHeight: 43,
    fontWeight: '800',
    letterSpacing: -1.3,
    fontVariant: ['tabular-nums'],
  },
  balanceHint: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 5,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringValue: {
    fontSize: 21,
    lineHeight: 25,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  ringLabel: {
    fontSize: 10,
    marginTop: 1,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 11,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.075)',
  },
  statIcon: {
    width: 31,
    height: 31,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statCopy: {
    flex: 1,
  },
  statLabel: {
    fontSize: 10,
    lineHeight: 14,
  },
  statValue: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  errorCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  errorCopy: {
    flex: 1,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  pressed: {
    opacity: 0.6,
  },
});
