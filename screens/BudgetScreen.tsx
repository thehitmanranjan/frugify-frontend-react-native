import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../components/Header';
import BottomNav from '../components/BottomNav';
import CategoryIcon from '../components/CategoryIcon';
import BudgetProgressBar from '../components/BudgetProgressBar';
import BudgetFormModal from '../components/BudgetFormModal';
import { AppButton, IconButton, SectionHeader, SheetHeader } from '../components/ui';
import { useCategories } from '../hooks/useCategories';
import {
  useCreateLocalBudget,
  useDeleteLocalBudget,
  useLocalBudgets,
  useUpdateLocalBudget,
} from '../hooks/useBudgets';
import { useCombinedSummary } from '../hooks/useCombinedTransactions';
import { formatCurrency } from '../lib/formatters';
import { getQueryTimeFormat } from '../lib/date-utils';
import { useTheme } from '../contexts/ThemeContext';
import { LocalBudget } from '../lib/database';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function BudgetScreen() {
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const { data: categories } = useCategories('expense');
  const now = new Date();
  const [currentMonth, setCurrentMonth] = useState(now.getMonth() + 1);
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const { data: budgets, isLoading, refetch } = useLocalBudgets(currentMonth, currentYear);
  const { data: summary } = useCombinedSummary(
    'month',
    getQueryTimeFormat(new Date(currentYear, currentMonth - 1, 1)),
    getQueryTimeFormat(new Date(currentYear, currentMonth, 0))
  );
  const createBudget = useCreateLocalBudget();
  const updateBudget = useUpdateLocalBudget();
  const deleteBudget = useDeleteLocalBudget();
  const [formVisible, setFormVisible] = useState(false);
  const [editingBudget, setEditingBudget] = useState<LocalBudget | null>(null);
  const [monthPickerVisible, setMonthPickerVisible] = useState(false);
  const [pickerYear, setPickerYear] = useState(currentYear);
  const [refreshing, setRefreshing] = useState(false);

  const spendingByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    let totalExpense = 0;
    summary?.categoryData?.forEach((category) => {
      if (category.type === 'expense') {
        map[category.id.toString()] = category.amount;
        totalExpense += category.amount;
      }
    });
    map.overall = totalExpense;
    return map;
  }, [summary]);

  const { overallBudget, categoryBudgets } = useMemo(() => ({
    overallBudget: budgets?.find((budget) => budget.categoryId === null) || null,
    categoryBudgets: budgets?.filter((budget) => budget.categoryId !== null) || [],
  }), [budgets]);

  const goToPreviousMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear(currentYear - 1);
    } else setCurrentMonth(currentMonth - 1);
  };

  const goToNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear(currentYear + 1);
    } else setCurrentMonth(currentMonth + 1);
  };

  const goToCurrentMonth = () => {
    setCurrentMonth(now.getMonth() + 1);
    setCurrentYear(now.getFullYear());
  };

  const handleCreateBudget = (data: { amount: number; month: number; year: number; categoryId: number | null }) => {
    createBudget.mutate(data, { onError: (error) => Alert.alert('Unable to create budget', error.message) });
  };

  const handleUpdateBudget = (data: { amount: number; month: number; year: number; categoryId: number | null }) => {
    if (!editingBudget) return;
    updateBudget.mutate({
      localId: editingBudget.localId,
      serverId: editingBudget.serverId,
      updates: data,
    });
  };

  const handleDeleteBudget = (budget: LocalBudget) => {
    Alert.alert(
      'Delete this budget?',
      `This ${budget.categoryId === null ? 'overall' : 'category'} plan will be removed. Your transactions will stay untouched.`,
      [
        { text: 'Keep budget', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteBudget.mutate(budget.localId) },
      ]
    );
  };

  const openEditForm = (budget: LocalBudget) => {
    setEditingBudget(budget);
    setFormVisible(true);
  };

  const openCreateForm = () => {
    setEditingBudget(null);
    setFormVisible(true);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    queryClient.invalidateQueries({ queryKey: ['local-budgets'] });
    setRefreshing(false);
  };

  const totalSpent = spendingByCategory.overall || 0;
  const isCurrentMonth = currentMonth === now.getMonth() + 1 && currentYear === now.getFullYear();

  const renderSyncIcon = (budget: LocalBudget, inverse = false) => {
    if (budget.syncStatus === 'pending') {
      return <MaterialCommunityIcons name="cloud-upload-outline" size={14} color={inverse ? theme.colors.heroAccent : theme.colors.warning} />;
    }
    if (budget.syncStatus === 'error') {
      return <MaterialCommunityIcons name="alert-circle-outline" size={14} color={inverse ? '#FFC0C3' : theme.colors.danger} />;
    }
    return null;
  };

  const renderCategoryBudgetCard = ({ item: budget }: { item: LocalBudget }) => {
    const category = categories?.find((item) => item.id === budget.categoryId);
    const spent = spendingByCategory[budget.categoryId?.toString() || ''] || 0;
    return (
      <View style={[styles.budgetCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <View style={styles.budgetCardHeader}>
          <CategoryIcon name={category?.icon || 'help-circle-outline'} color={category?.color || '#829087'} size={20} />
          <View style={styles.categoryCopy}>
            <View style={styles.categoryNameRow}>
              <Text style={[styles.categoryName, { color: theme.colors.text }]} numberOfLines={1}>{category?.name || 'Unknown category'}</Text>
              {renderSyncIcon(budget)}
            </View>
            <Text style={[styles.categoryAmount, { color: theme.colors.textSecondary }]} numberOfLines={1}>
              {formatCurrency(spent)} of {formatCurrency(budget.amount)}
            </Text>
          </View>
          <View style={styles.budgetActions}>
            <IconButton icon="pencil-outline" accessibilityLabel={`Edit ${category?.name || 'category'} budget`} onPress={() => openEditForm(budget)} size={18} style={styles.cardAction} />
            <IconButton icon="delete-outline" accessibilityLabel={`Delete ${category?.name || 'category'} budget`} onPress={() => handleDeleteBudget(budget)} size={18} color={theme.colors.danger} backgroundColor={theme.colors.dangerSoft} style={styles.cardAction} />
          </View>
        </View>
        <BudgetProgressBar label="Budget used" spent={spent} budget={budget.amount} color={category?.color} />
      </View>
    );
  };

  const listHeader = (
    <>
      <View style={[styles.monthNav, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <IconButton icon="chevron-left" accessibilityLabel="Previous month" onPress={goToPreviousMonth} />
        <Pressable
          onPress={() => {
            setPickerYear(currentYear);
            setMonthPickerVisible(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Choose month and year"
          style={({ pressed }) => [styles.monthLabel, pressed && styles.pressed]}
        >
          <Text style={[styles.monthText, { color: theme.colors.text }]}>{MONTH_NAMES[currentMonth - 1]} {currentYear}</Text>
          <View style={styles.monthHintRow}>
            <Text style={[styles.monthHint, { color: theme.colors.textSecondary }]}>{isCurrentMonth ? 'Current month' : 'Tap to choose a month'}</Text>
            <MaterialCommunityIcons name="chevron-down" size={14} color={theme.colors.placeholder} />
          </View>
        </Pressable>
        <IconButton icon="chevron-right" accessibilityLabel="Next month" onPress={goToNextMonth} />
      </View>

      {overallBudget ? (
        <View style={[styles.overallCard, { backgroundColor: theme.colors.hero, shadowColor: theme.colors.hero }]}>
          <View style={[styles.overallOrb, { backgroundColor: theme.colors.heroAccent }]} />
          <View style={styles.overallHeader}>
            <View style={styles.overallTitleRow}>
              <View style={styles.walletIcon}>
                <MaterialCommunityIcons name="wallet-outline" size={20} color={theme.colors.heroAccent} />
              </View>
              <View>
                <Text style={[styles.overallEyebrow, { color: theme.colors.heroAccent }]}>MONTHLY PLAN</Text>
                <View style={styles.overallTitleCopy}>
                  <Text style={[styles.overallTitle, { color: theme.colors.heroText }]}>Overall budget</Text>
                  {renderSyncIcon(overallBudget, true)}
                </View>
              </View>
            </View>
            <View style={styles.overallActions}>
              <IconButton icon="pencil-outline" accessibilityLabel="Edit overall budget" onPress={() => openEditForm(overallBudget)} size={18} color={theme.colors.heroText} backgroundColor="rgba(255,255,255,0.1)" style={styles.cardAction} />
              <IconButton icon="delete-outline" accessibilityLabel="Delete overall budget" onPress={() => handleDeleteBudget(overallBudget)} size={18} color="#FFC0C3" backgroundColor="rgba(255,255,255,0.1)" style={styles.cardAction} />
            </View>
          </View>

          <Text style={[styles.remainingLabel, { color: theme.colors.heroMuted }]}>
            {overallBudget.amount - totalSpent >= 0 ? 'Left to spend' : 'Over budget by'}
          </Text>
          <Text style={[styles.remainingValue, { color: overallBudget.amount - totalSpent >= 0 ? theme.colors.heroText : '#FFC0C3' }]} numberOfLines={1} adjustsFontSizeToFit>
            {formatCurrency(Math.abs(overallBudget.amount - totalSpent))}
          </Text>

          <View style={styles.heroProgressTrack}>
            <View
              style={[
                styles.heroProgressFill,
                {
                  width: `${Math.min(totalSpent / overallBudget.amount * 100, 100)}%`,
                  backgroundColor: totalSpent > overallBudget.amount ? '#FFC0C3' : theme.colors.heroAccent,
                },
              ]}
            />
          </View>
          <View style={styles.heroProgressLabels}>
            <Text style={[styles.heroProgressText, { color: theme.colors.heroMuted }]}>{Math.round(totalSpent / overallBudget.amount * 100)}% used</Text>
            <Text style={[styles.heroProgressText, { color: theme.colors.heroMuted }]}>{formatCurrency(overallBudget.amount)} planned</Text>
          </View>

          <View style={styles.overallStats}>
            <View style={styles.overallStat}>
              <Text style={[styles.overallStatLabel, { color: theme.colors.heroMuted }]}>Budget</Text>
              <Text style={[styles.overallStatValue, { color: theme.colors.heroText }]} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(overallBudget.amount)}</Text>
            </View>
            <View style={[styles.overallStat, styles.overallStatMiddle, { borderColor: 'rgba(255,255,255,0.12)' }]}>
              <Text style={[styles.overallStatLabel, { color: theme.colors.heroMuted }]}>Spent</Text>
              <Text style={[styles.overallStatValue, { color: theme.colors.heroText }]} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(totalSpent)}</Text>
            </View>
            <View style={styles.overallStat}>
              <Text style={[styles.overallStatLabel, { color: theme.colors.heroMuted }]}>Categories</Text>
              <Text style={[styles.overallStatValue, { color: theme.colors.heroText }]}>{categoryBudgets.length}</Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={[styles.setupCard, { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.primary }]}>
          <View style={[styles.setupIcon, { backgroundColor: theme.colors.surface }]}>
            <MaterialCommunityIcons name="wallet-plus-outline" size={29} color={theme.colors.primary} />
          </View>
          <Text style={[styles.setupTitle, { color: theme.colors.text }]}>Give your month a plan</Text>
          <Text style={[styles.setupText, { color: theme.colors.textSecondary }]}>Set one overall limit, then break it down by category when you are ready.</Text>
          <AppButton label="Set monthly budget" icon="plus" onPress={openCreateForm} style={styles.setupButton} />
        </View>
      )}

      <View style={styles.categorySectionHeader}>
        <SectionHeader
          title="Category budgets"
          subtitle={`${categoryBudgets.length} plan${categoryBudgets.length === 1 ? '' : 's'} for ${MONTH_NAMES[currentMonth - 1]}`}
        />
        <IconButton icon="plus" accessibilityLabel="Add category budget" onPress={openCreateForm} color={theme.colors.onPrimary} backgroundColor={theme.colors.primary} />
      </View>
    </>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <Header title="Budget" subtitle="A realistic plan for every rupee." />
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>Loading your monthly plan…</Text>
        </View>
      ) : (
        <FlatList
          data={categoryBudgets}
          keyExtractor={(item) => item.localId}
          renderItem={renderCategoryBudgetCard}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <View style={[styles.emptyIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                <MaterialCommunityIcons name="shape-plus" size={28} color={theme.colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>Make it more specific</Text>
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>Add limits for food, travel, shopping, or anything you want to keep an eye on.</Text>
              <AppButton label="Add category budget" icon="plus" variant="secondary" compact onPress={openCreateForm} style={styles.emptyButton} />
            </View>
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} colors={[theme.colors.primary]} />}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
      <BottomNav />

      <BudgetFormModal
        visible={formVisible}
        onClose={() => {
          setFormVisible(false);
          setEditingBudget(null);
        }}
        onSubmit={editingBudget ? handleUpdateBudget : handleCreateBudget}
        isEditing={!!editingBudget}
        initialData={editingBudget ? {
          amount: editingBudget.amount,
          month: editingBudget.month,
          year: editingBudget.year,
          categoryId: editingBudget.categoryId,
        } : { month: currentMonth, year: currentYear }}
      />

      <Modal visible={monthPickerVisible} animationType="slide" transparent onRequestClose={() => setMonthPickerVisible(false)}>
        <View style={[styles.pickerOverlay, { backgroundColor: theme.colors.backdrop }]}>
          <View style={[styles.pickerSheet, { backgroundColor: theme.colors.surface }]}>
            <SheetHeader title="Choose a month" subtitle="View or plan any month in your budget history." onClose={() => setMonthPickerVisible(false)} />
            <View style={styles.pickerYearRow}>
              <IconButton icon="chevron-left" accessibilityLabel="Previous year" onPress={() => setPickerYear(pickerYear - 1)} />
              <Text style={[styles.pickerYearText, { color: theme.colors.text }]}>{pickerYear}</Text>
              <IconButton icon="chevron-right" accessibilityLabel="Next year" onPress={() => setPickerYear(pickerYear + 1)} />
            </View>
            <View style={styles.pickerMonthGrid}>
              {MONTH_NAMES.map((name, index) => {
                const month = index + 1;
                const selected = month === currentMonth && pickerYear === currentYear;
                const current = month === now.getMonth() + 1 && pickerYear === now.getFullYear();
                return (
                  <Pressable
                    key={month}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.pickerMonthItem,
                      { backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceVariant },
                      current && !selected && { borderColor: theme.colors.primary, borderWidth: 1 },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      setCurrentMonth(month);
                      setCurrentYear(pickerYear);
                      setMonthPickerVisible(false);
                    }}
                  >
                    <Text style={[styles.pickerMonthText, { color: selected ? theme.colors.onPrimary : current ? theme.colors.primary : theme.colors.text }]}>{name.substring(0, 3)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <AppButton
              label="Go to current month"
              icon="calendar-today"
              variant="secondary"
              onPress={() => {
                goToCurrentMonth();
                setMonthPickerVisible(false);
              }}
              style={styles.todayButton}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { marginTop: 15, fontSize: 13 },
  listContent: { paddingBottom: 28 },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 20,
    borderWidth: 1,
    padding: 6,
  },
  monthLabel: { flex: 1, alignItems: 'center', paddingVertical: 3 },
  monthText: { fontSize: 16, lineHeight: 21, fontWeight: '800', letterSpacing: -0.2 },
  monthHintRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  monthHint: { fontSize: 10, lineHeight: 14 },
  overallCard: {
    marginHorizontal: 20,
    borderRadius: 28,
    padding: 21,
    marginBottom: 24,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 22,
    elevation: 6,
  },
  overallOrb: { position: 'absolute', width: 190, height: 190, borderRadius: 95, right: -90, top: -75, opacity: 0.07 },
  overallHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  overallTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  walletIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.09)', alignItems: 'center', justifyContent: 'center' },
  overallEyebrow: { fontSize: 9, lineHeight: 12, fontWeight: '800', letterSpacing: 1.3 },
  overallTitleCopy: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  overallTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700', marginTop: 2 },
  overallActions: { flexDirection: 'row', gap: 6 },
  cardAction: { width: 37, height: 37, borderRadius: 13 },
  remainingLabel: { fontSize: 12, lineHeight: 17 },
  remainingValue: { fontSize: 36, lineHeight: 44, fontWeight: '800', letterSpacing: -1.2, fontVariant: ['tabular-nums'], marginTop: 2 },
  heroProgressTrack: { height: 9, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.13)', overflow: 'hidden', marginTop: 20 },
  heroProgressFill: { height: '100%', borderRadius: 5 },
  heroProgressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  heroProgressText: { fontSize: 10, lineHeight: 14 },
  overallStats: { flexDirection: 'row', marginTop: 20, paddingTop: 17, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)' },
  overallStat: { flex: 1, alignItems: 'center', minWidth: 0 },
  overallStatMiddle: { borderLeftWidth: 1, borderRightWidth: 1 },
  overallStatLabel: { fontSize: 10, lineHeight: 14, marginBottom: 4 },
  overallStatValue: { fontSize: 13, lineHeight: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  setupCard: { marginHorizontal: 20, marginBottom: 24, borderRadius: 26, borderWidth: 1, padding: 24, alignItems: 'center' },
  setupIcon: { width: 62, height: 62, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  setupTitle: { fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4 },
  setupText: { fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 7 },
  setupButton: { marginTop: 18, alignSelf: 'stretch' },
  categorySectionHeader: { marginHorizontal: 20, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  budgetCard: { marginHorizontal: 20, marginBottom: 11, borderRadius: 22, borderWidth: 1, padding: 16 },
  budgetCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  categoryCopy: { flex: 1, marginLeft: 11, marginRight: 8 },
  categoryNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  categoryName: { flexShrink: 1, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  categoryAmount: { fontSize: 11, lineHeight: 15, marginTop: 3, fontVariant: ['tabular-nums'] },
  budgetActions: { flexDirection: 'row', gap: 6 },
  emptyCard: { marginHorizontal: 20, borderRadius: 22, borderWidth: 1, padding: 24, alignItems: 'center' },
  emptyIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  emptyText: { fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  emptyButton: { marginTop: 17 },
  pickerOverlay: { flex: 1, justifyContent: 'flex-end' },
  pickerSheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 32 },
  pickerYearRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  pickerYearText: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  pickerMonthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  pickerMonthItem: { width: '23%', minHeight: 49, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  pickerMonthText: { fontSize: 14, fontWeight: '700' },
  todayButton: { marginTop: 20 },
  pressed: { opacity: 0.6 },
});
