import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../components/Header';
import BottomNav from '../components/BottomNav';
import DateSelector from '../components/DateSelector';
import TimeRangeSelector from '../components/TimeRangeSelector';
import BudgetSummary from '../components/BudgetSummary';
import DashboardBudgets from '../components/DashboardBudgets';
import AddTransactionSheet from '../components/AddTransactionSheet';
import SpeechToTextSheet from '../components/SpeechToTextSheet';
import ImportTransactionsSheet from '../components/ImportTransactionsSheet';
import SyncStatusIndicator from '../components/SyncStatusIndicator';
import TransactionSyncBadge from '../components/TransactionSyncBadge';
import CategoryIcon from '../components/CategoryIcon';
import BudgetProgressBar from '../components/BudgetProgressBar';
import { AppButton } from '../components/ui';
import { useCombinedSummary } from '../hooks/useCombinedTransactions';
import { useDate } from '../contexts/DateContext';
import { useSearch } from '../contexts/SearchContext';
import { useTheme } from '../contexts/ThemeContext';
import { useSync } from '../contexts/SyncContext';
import { useSettings } from '../contexts/SettingsContext';
import { formatTransactionDate, getProRataBudget, getQueryTimeFormat } from '../lib/date-utils';
import { formatTransactionAmount } from '../lib/formatters';
import { useLocalBudgets } from '../hooks/useBudgets';
import {
  getClipboardText,
  getInitialShare,
  recognizeSharedImage,
  subscribeToShares,
  SharedContent,
} from '../lib/shareIntent';
import type { TransactionWithCategory } from '../hooks/useTransactions';

type CategoryGroup = {
  category: TransactionWithCategory['category'];
  transactions: TransactionWithCategory[];
};

export default function HomeScreen() {
  const { theme } = useTheme();
  const { trackIncomeEnabled } = useSettings();
  const { searchTarget, clearSearchTarget } = useSearch();
  const { triggerSync, syncing } = useSync();
  const insets = useSafeAreaInsets();
  const [addTransactionVisible, setAddTransactionVisible] = useState(false);
  const [transactionType, setTransactionType] = useState<'expense' | 'income'>('expense');
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithCategory | null>(null);
  const [speechSheetVisible, setSpeechSheetVisible] = useState(false);
  const [importSheetVisible, setImportSheetVisible] = useState(false);
  const [importText, setImportText] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<string[]>([]);

  const { timeRange, startDate, endDate } = useDate();
  const startDateStr = getQueryTimeFormat(startDate);
  const endDateStr = getQueryTimeFormat(endDate);
  const { data: summary, isLoading, isError } = useCombinedSummary(timeRange, startDateStr, endDateStr);
  const currentMonth = startDate.getMonth() + 1;
  const currentYear = startDate.getFullYear();
  const { data: budgets } = useLocalBudgets(currentMonth, currentYear);
  const { data: monthlySummary } = useCombinedSummary(
    'month',
    getQueryTimeFormat(new Date(currentYear, currentMonth - 1, 1)),
    getQueryTimeFormat(new Date(currentYear, currentMonth, 0))
  );

  const showAddTransaction = (type: 'expense' | 'income') => {
    setTransactionType(type);
    setSelectedTransaction(null);
    setAddTransactionVisible(true);
  };

  const showEditTransaction = (transaction: TransactionWithCategory) => {
    setTransactionType(transaction.category.type === 'income' ? 'income' : 'expense');
    setSelectedTransaction(transaction);
    setAddTransactionVisible(true);
  };

  const openImportWithContent = useCallback(async (content: SharedContent) => {
    try {
      const text =
        content.type === 'text' ? content.text : await recognizeSharedImage(content.imageUri);
      if (!text || !text.trim()) {
        Alert.alert('Could not read that', 'We could not find transaction text in the shared item.');
        return;
      }
      setImportText(text);
      setImportSheetVisible(true);
    } catch (error) {
      console.warn('Could not import shared content:', error);
      Alert.alert('Could not import', 'Please try sharing the text again.');
    }
  }, []);

  useEffect(() => {
    let active = true;

    getInitialShare().then(content => {
      if (active && content) openImportWithContent(content);
    });

    const unsubscribe = subscribeToShares(content => {
      if (active) openImportWithContent(content);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [openImportWithContent]);

  const handleImportPress = async () => {
    const clipboard = await getClipboardText();
    setImportText(clipboard || '');
    setImportSheetVisible(true);
  };

  useEffect(() => {
    if (searchTarget && summary?.transactions) {
      const categoryId = searchTarget.categoryId.toString();
      setExpandedCategories((previous) => previous.includes(categoryId) ? previous : [...previous, categoryId]);
      const timeout = setTimeout(clearSearchTarget, 1200);
      return () => clearTimeout(timeout);
    }
  }, [searchTarget, summary, clearSearchTarget]);

  const groupedTransactions = useMemo<CategoryGroup[]>(() => {
    if (!summary?.transactions) return [];
    const groups: Record<string, CategoryGroup> = {};
    summary.transactions.forEach((transaction) => {
      if (!transaction.category) return;
      const categoryId = transaction.category.id.toString();
      if (!groups[categoryId]) groups[categoryId] = { category: transaction.category, transactions: [] };
      groups[categoryId].transactions.push(transaction);
    });
    const result = Object.values(groups);
    result.forEach((group) => group.transactions.sort((a, b) => Number(b.amount) - Number(a.amount)));
    result.sort((a, b) => {
      const totalA = a.transactions.reduce((sum, transaction) => sum + Number(transaction.amount), 0);
      const totalB = b.transactions.reduce((sum, transaction) => sum + Number(transaction.amount), 0);
      return totalB - totalA;
    });
    return result;
  }, [summary]);

  const renderListHeader = () => (
    <>
      <TimeRangeSelector />
      <DateSelector />
      <BudgetSummary />
      <DashboardBudgets />
      <View style={styles.activityHeader}>
        <View style={styles.activityCopy}>
          <Text style={[styles.activityTitle, { color: theme.colors.text }]}>Activity</Text>
          <Text style={[styles.activitySubtitle, { color: theme.colors.textSecondary }]}>
            {summary?.transactions?.length || 0} transaction{summary?.transactions?.length === 1 ? '' : 's'}, grouped by category
          </Text>
        </View>
        <SyncStatusIndicator onPress={triggerSync} />
      </View>
    </>
  );

  const renderCategoryGroup = ({ item }: { item: CategoryGroup }) => {
    const categoryId = item.category.id.toString();
    const isExpanded = expandedCategories.includes(categoryId);
    const total = item.transactions.reduce((sum, transaction) => sum + (Number(transaction.amount) || 0), 0);
    const categoryBudget = budgets?.find((budget) => budget.categoryId === item.category.id);
    const categoryMonthlySpend = monthlySummary?.categoryData?.find((category) => category.id === item.category.id)?.amount || 0;
    const proRataBudget = categoryBudget
      ? getProRataBudget(categoryBudget.amount, timeRange, startDate, categoryMonthlySpend, total)
      : null;
    const isOverBudget = proRataBudget !== null && total > proRataBudget;
    const isIncome = item.category.type === 'income';

    return (
      <View style={[styles.groupCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          accessibilityLabel={`${item.category.name}, ${formatTransactionAmount(total, item.category.type)}`}
          style={({ pressed }) => [styles.categoryRow, pressed && styles.rowPressed]}
          onPress={() => setExpandedCategories((previous) =>
            previous.includes(categoryId) ? previous.filter((id) => id !== categoryId) : [...previous, categoryId]
          )}
        >
          <CategoryIcon name={item.category.icon} color={item.category.color} size={21} />
          <View style={styles.categoryCopy}>
            <View style={styles.categoryNameRow}>
              <Text style={[styles.categoryName, { color: theme.colors.text }]} numberOfLines={1}>{item.category.name}</Text>
              {isOverBudget && <MaterialCommunityIcons name="alert-circle" size={15} color={theme.colors.danger} />}
            </View>
            <Text style={[styles.categoryMeta, { color: theme.colors.textSecondary }]}>
              {item.transactions.length} transaction{item.transactions.length === 1 ? '' : 's'}
            </Text>
          </View>
          <Text style={[styles.categoryAmount, { color: isIncome ? theme.colors.success : theme.colors.text }]}>
            {formatTransactionAmount(total, item.category.type)}
          </Text>
          <View style={[styles.expandIcon, { backgroundColor: isExpanded ? theme.colors.primaryContainer : theme.colors.surfaceVariant }]}>
            <MaterialCommunityIcons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={isExpanded ? theme.colors.primary : theme.colors.placeholder}
            />
          </View>
        </Pressable>

        {isExpanded && (
          <View style={[styles.expandedContent, { backgroundColor: theme.colors.surfaceVariant }]}>
            {proRataBudget !== null && (
              <View style={[styles.categoryBudget, { backgroundColor: theme.colors.surface }]}>
                <BudgetProgressBar
                  label={`${item.category.name} budget`}
                  spent={total}
                  budget={proRataBudget}
                  color={item.category.color}
                  compact
                />
              </View>
            )}
            {item.transactions.map((transaction, index) => {
              const isSearched = searchTarget?.transactionId === transaction.id;
              return (
                <Pressable
                  key={`${transaction.id}-${(transaction as any)._localId || 'server'}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${transaction.description || item.category.name}`}
                  style={({ pressed }) => [
                    styles.transactionRow,
                    index < item.transactions.length - 1 && { borderBottomColor: theme.colors.border, borderBottomWidth: 1 },
                    isSearched && { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.primary, borderWidth: 1, borderRadius: 13 },
                    pressed && styles.rowPressed,
                  ]}
                  onPress={() => showEditTransaction(transaction)}
                >
                  <View style={[styles.transactionDot, { backgroundColor: item.category.color }]} />
                  <View style={styles.transactionCopy}>
                    <View style={styles.transactionDescriptionRow}>
                      <Text style={[styles.transactionDescription, { color: theme.colors.text }]} numberOfLines={1}>
                        {transaction.description || item.category.name}
                      </Text>
                      {(transaction as any)._syncStatus && (
                        <TransactionSyncBadge syncStatus={(transaction as any)._syncStatus} size={14} />
                      )}
                    </View>
                    <Text style={[styles.transactionDate, { color: theme.colors.textSecondary }]}>
                      {formatTransactionDate(transaction.date)}{isSearched ? ' · Search match' : ''}
                    </Text>
                  </View>
                  <Text style={[styles.transactionAmount, { color: transaction.category.type === 'income' ? theme.colors.success : theme.colors.text }]}>
                    {formatTransactionAmount(transaction.amount, transaction.category.type)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  const quickActions = (
    <View style={[styles.quickActions, { bottom: Math.max(insets.bottom, 8) + 86 }]} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Import from clipboard or share"
        onPress={handleImportPress}
        style={({ pressed }) => [
          styles.voiceButton,
          { backgroundColor: theme.colors.elevated, borderColor: theme.colors.border, shadowColor: theme.colors.text },
          pressed && styles.actionPressed,
        ]}
      >
        <MaterialCommunityIcons name="content-paste" size={21} color={theme.colors.primary} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add transaction by voice"
        onPress={() => setSpeechSheetVisible(true)}
        style={({ pressed }) => [
          styles.voiceButton,
          { backgroundColor: theme.colors.elevated, borderColor: theme.colors.border, shadowColor: theme.colors.text },
          pressed && styles.actionPressed,
        ]}
      >
        <MaterialCommunityIcons name="microphone-outline" size={23} color={theme.colors.primary} />
      </Pressable>
      {trackIncomeEnabled && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add income"
          onPress={() => showAddTransaction('income')}
          style={({ pressed }) => [
            styles.incomeAction,
            { backgroundColor: theme.colors.elevated, borderColor: theme.colors.border, shadowColor: theme.colors.text },
            pressed && styles.actionPressed,
          ]}
        >
          <MaterialCommunityIcons name="arrow-down-left" size={19} color={theme.colors.success} />
          <Text style={[styles.incomeActionText, { color: theme.colors.success }]}>Income</Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add expense"
        onPress={() => showAddTransaction('expense')}
        style={({ pressed }) => [
          styles.expenseAction,
          { backgroundColor: theme.colors.primary, shadowColor: theme.colors.primary },
          pressed && styles.actionPressed,
        ]}
      >
        <MaterialCommunityIcons name="plus" size={21} color={theme.colors.onPrimary} />
        <Text style={[styles.expenseActionText, { color: theme.colors.onPrimary }]}>Expense</Text>
      </Pressable>
    </View>
  );

  const sheets = (
    <>
      <AddTransactionSheet
        isVisible={addTransactionVisible}
        transactionType={transactionType}
        onClose={() => setAddTransactionVisible(false)}
        transaction={selectedTransaction}
      />
      <SpeechToTextSheet isVisible={speechSheetVisible} onClose={() => setSpeechSheetVisible(false)} />
      <ImportTransactionsSheet
        isVisible={importSheetVisible}
        initialText={importText}
        onClose={() => setImportSheetVisible(false)}
      />
    </>
  );

  if (isLoading || isError) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
        <Header />
        <View style={styles.stateContainer}>
          {isLoading ? (
            <>
              <View style={[styles.stateIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
              </View>
              <Text style={[styles.stateTitle, { color: theme.colors.text }]}>Getting your activity</Text>
              <Text style={[styles.stateText, { color: theme.colors.textSecondary }]}>Your latest transactions and balances will appear here.</Text>
            </>
          ) : (
            <>
              <View style={[styles.stateIcon, { backgroundColor: theme.colors.dangerSoft }]}>
                <MaterialCommunityIcons name="cloud-alert" size={35} color={theme.colors.danger} />
              </View>
              <Text style={[styles.stateTitle, { color: theme.colors.text }]}>We lost the connection</Text>
              <Text style={[styles.stateText, { color: theme.colors.textSecondary }]}>Check your connection, then sync again. Your locally saved transactions are safe.</Text>
              <AppButton label="Try syncing again" icon="refresh" onPress={triggerSync} style={styles.retryButton} />
            </>
          )}
        </View>
        <BottomNav />
        {sheets}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <Header />
      <FlatList
        data={groupedTransactions}
        keyExtractor={(item) => item.category.id.toString()}
        renderItem={renderCategoryGroup}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={
          <View style={[styles.emptyCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.colors.primaryContainer }]}>
              <MaterialCommunityIcons name="note-plus-outline" size={31} color={theme.colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>A fresh start</Text>
            <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>No activity in this period yet. Add a transaction or try a different date.</Text>
            <AppButton label="Add a transaction" icon="plus" compact onPress={() => showAddTransaction('expense')} style={styles.emptyButton} />
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={syncing} onRefresh={triggerSync} tintColor={theme.colors.primary} colors={[theme.colors.primary]} />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      />
      {quickActions}
      <BottomNav />
      {sheets}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 172,
  },
  activityHeader: {
    marginHorizontal: 20,
    marginBottom: 13,
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  activityCopy: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  activitySubtitle: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  groupCard: {
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 21,
    borderWidth: 1,
    overflow: 'hidden',
  },
  categoryRow: {
    minHeight: 73,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
  },
  categoryCopy: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  categoryNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  categoryName: {
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: -0.15,
  },
  categoryMeta: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 3,
  },
  categoryAmount: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginRight: 8,
  },
  expandIcon: {
    width: 27,
    height: 27,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedContent: {
    marginHorizontal: 9,
    marginBottom: 9,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  categoryBudget: {
    borderRadius: 13,
    padding: 12,
    marginVertical: 7,
  },
  transactionRow: {
    minHeight: 63,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 5,
  },
  transactionDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginHorizontal: 6,
  },
  transactionCopy: {
    flex: 1,
    marginRight: 8,
  },
  transactionDescriptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transactionDescription: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  transactionDate: {
    fontSize: 10,
    lineHeight: 14,
    marginTop: 3,
  },
  transactionAmount: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  rowPressed: {
    opacity: 0.62,
  },
  quickActions: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 9,
    zIndex: 30,
  },
  voiceButton: {
    width: 54,
    height: 54,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 7,
  },
  incomeAction: {
    flex: 0.9,
    height: 54,
    borderRadius: 19,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 7,
  },
  incomeActionText: {
    fontSize: 13,
    fontWeight: '800',
  },
  expenseAction: {
    flex: 1.1,
    height: 54,
    borderRadius: 19,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  expenseActionText: {
    fontSize: 14,
    fontWeight: '800',
  },
  actionPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }],
  },
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 38,
    paddingBottom: 40,
  },
  stateIcon: {
    width: 76,
    height: 76,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  stateTitle: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  stateText: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  retryButton: {
    marginTop: 24,
  },
  emptyCard: {
    marginHorizontal: 20,
    marginTop: 4,
    borderRadius: 23,
    borderWidth: 1,
    padding: 25,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 7,
  },
  emptyButton: {
    marginTop: 18,
  },
});
