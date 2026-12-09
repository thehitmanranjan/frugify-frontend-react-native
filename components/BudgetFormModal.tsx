import React, { useEffect, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useCategories } from '../hooks/useCategories';
import { useLocalBudgets } from '../hooks/useBudgets';
import CategoryIcon from './CategoryIcon';
import { AppButton, SheetHeader } from './ui';

interface BudgetFormModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: { amount: number; month: number; year: number; categoryId: number | null }) => void;
  initialData?: { amount?: number; month?: number; year?: number; categoryId?: number | null };
  isEditing?: boolean;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function BudgetFormModal({ visible, onClose, onSubmit, initialData, isEditing = false }: BudgetFormModalProps) {
  const { theme } = useTheme();
  const { data: allCategories } = useCategories('expense');
  const categories = React.useMemo(() => allCategories?.filter((category) => category.type === 'expense'), [allCategories]);
  const now = new Date();
  const [amount, setAmount] = useState(initialData?.amount?.toString() || '');
  const [selectedMonth, setSelectedMonth] = useState(initialData?.month || now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(initialData?.year || now.getFullYear());
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    initialData?.categoryId !== undefined ? initialData.categoryId : null
  );
  const { data: budgets } = useLocalBudgets(selectedMonth, selectedYear);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  useEffect(() => {
    if (visible) {
      setAmount(initialData?.amount?.toString() || '');
      setSelectedMonth(initialData?.month || now.getMonth() + 1);
      setSelectedYear(initialData?.year || now.getFullYear());
      setSelectedCategoryId(initialData?.categoryId !== undefined ? initialData.categoryId : null);
      setShowCategoryPicker(false);
      setShowMonthPicker(false);
    }
  }, [visible, initialData]);

  const handleSubmit = () => {
    const numericAmount = parseFloat(amount);
    if (!amount.trim() || Number.isNaN(numericAmount)) {
      Alert.alert('Enter a valid amount', 'Use numbers to set your budget amount.');
      return;
    }
    if (numericAmount <= 0) {
      Alert.alert('Amount is too small', 'Your budget must be greater than zero.');
      return;
    }
    if (numericAmount > 10000000) {
      Alert.alert('Amount is too large', 'Check the amount and enter a budget below ₹1,00,00,000.');
      return;
    }
    if (selectedCategoryId !== null && budgets) {
      const overallBudget = budgets.find((budget) => budget.categoryId === null);
      if (overallBudget && numericAmount > overallBudget.amount) {
        Alert.alert('Above your overall plan', `A category budget cannot exceed your overall budget of ₹${overallBudget.amount}.`);
        return;
      }
    }
    if (selectedCategoryId === null && budgets) {
      const highestCategoryBudget = budgets
        .filter((budget) => budget.categoryId !== null)
        .reduce((maximum, budget) => Math.max(maximum, budget.amount), 0);
      if (numericAmount < highestCategoryBudget) {
        Alert.alert('Below a category plan', `Your overall budget must be at least ₹${highestCategoryBudget}, your highest category budget.`);
        return;
      }
    }
    onSubmit({ amount: numericAmount, month: selectedMonth, year: selectedYear, categoryId: selectedCategoryId });
    onClose();
  };

  const selectedCategory = categories?.find((category) => category.id === selectedCategoryId);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop }]}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalContainer}>
            <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]}>
              <SheetHeader
                title={isEditing ? 'Edit budget' : 'Create a budget'}
                subtitle="Set an amount that feels ambitious, realistic, and yours."
                onClose={onClose}
              />
              <ScrollView style={styles.formScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={[styles.label, { color: theme.colors.textSecondary }]}>BUDGET AMOUNT</Text>
                <View style={[styles.amountShell, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border }]}>
                  <Text style={[styles.currency, { color: theme.colors.primary }]}>₹</Text>
                  <TextInput
                    style={[styles.amountInput, { color: theme.colors.text }]}
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={theme.colors.placeholder}
                    selectionColor={theme.colors.primary}
                    autoFocus
                    accessibilityLabel="Budget amount"
                  />
                  <Text style={[styles.amountSuffix, { color: theme.colors.placeholder }]}>INR</Text>
                </View>

                <Text style={[styles.label, { color: theme.colors.textSecondary }]}>BUDGET PERIOD</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showMonthPicker }}
                  style={({ pressed }) => [styles.selector, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border }, pressed && styles.pressed]}
                  onPress={() => {
                    setShowMonthPicker((value) => !value);
                    setShowCategoryPicker(false);
                  }}
                >
                  <View style={[styles.selectorIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                    <MaterialCommunityIcons name="calendar-month-outline" size={20} color={theme.colors.primary} />
                  </View>
                  <View style={styles.selectorCopy}>
                    <Text style={[styles.selectorLabel, { color: theme.colors.textSecondary }]}>Month and year</Text>
                    <Text style={[styles.selectorText, { color: theme.colors.text }]}>{MONTH_NAMES[selectedMonth - 1]} {selectedYear}</Text>
                  </View>
                  <MaterialCommunityIcons name={showMonthPicker ? 'chevron-up' : 'chevron-down'} size={20} color={theme.colors.placeholder} />
                </Pressable>

                {showMonthPicker && (
                  <View style={[styles.inlinePicker, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <View style={styles.yearNav}>
                      <Pressable onPress={() => setSelectedYear(selectedYear - 1)} hitSlop={10} accessibilityLabel="Previous year">
                        <MaterialCommunityIcons name="chevron-left" size={27} color={theme.colors.primary} />
                      </Pressable>
                      <Text style={[styles.yearText, { color: theme.colors.text }]}>{selectedYear}</Text>
                      <Pressable onPress={() => setSelectedYear(selectedYear + 1)} hitSlop={10} accessibilityLabel="Next year">
                        <MaterialCommunityIcons name="chevron-right" size={27} color={theme.colors.primary} />
                      </Pressable>
                    </View>
                    <View style={styles.monthGrid}>
                      {MONTH_NAMES.map((name, index) => {
                        const month = index + 1;
                        const selected = month === selectedMonth;
                        return (
                          <Pressable
                            key={month}
                            accessibilityState={{ selected }}
                            style={({ pressed }) => [
                              styles.monthItem,
                              { backgroundColor: selected ? theme.colors.primary : theme.colors.surface },
                              pressed && styles.pressed,
                            ]}
                            onPress={() => {
                              setSelectedMonth(month);
                              setShowMonthPicker(false);
                            }}
                          >
                            <Text style={[styles.monthText, { color: selected ? theme.colors.onPrimary : theme.colors.text }]}>{name.substring(0, 3)}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}

                <Text style={[styles.label, { color: theme.colors.textSecondary }]}>APPLIES TO</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showCategoryPicker }}
                  style={({ pressed }) => [styles.selector, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border }, pressed && styles.pressed]}
                  onPress={() => {
                    setShowCategoryPicker((value) => !value);
                    setShowMonthPicker(false);
                  }}
                >
                  {selectedCategory ? (
                    <CategoryIcon name={selectedCategory.icon} color={selectedCategory.color} size={18} style={styles.selectorCategoryIcon} />
                  ) : (
                    <View style={[styles.selectorIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                      <MaterialCommunityIcons name="wallet-outline" size={20} color={theme.colors.primary} />
                    </View>
                  )}
                  <View style={styles.selectorCopy}>
                    <Text style={[styles.selectorLabel, { color: theme.colors.textSecondary }]}>Category</Text>
                    <Text style={[styles.selectorText, { color: theme.colors.text }]} numberOfLines={1}>
                      {selectedCategoryId === null ? 'Overall budget' : selectedCategory?.name || 'Select category'}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name={showCategoryPicker ? 'chevron-up' : 'chevron-down'} size={20} color={theme.colors.placeholder} />
                </Pressable>

                {showCategoryPicker && (
                  <ScrollView nestedScrollEnabled style={[styles.categoryList, { backgroundColor: theme.colors.surfaceVariant }]} keyboardShouldPersistTaps="handled">
                    <Pressable
                      style={({ pressed }) => [styles.categoryItem, selectedCategoryId === null && { backgroundColor: theme.colors.primaryContainer }, pressed && styles.pressed]}
                      onPress={() => {
                        setSelectedCategoryId(null);
                        setShowCategoryPicker(false);
                      }}
                    >
                      <MaterialCommunityIcons name="wallet-outline" size={20} color={theme.colors.primary} />
                      <Text style={[styles.categoryItemText, { color: theme.colors.text }]}>Overall · All categories</Text>
                      {selectedCategoryId === null && <MaterialCommunityIcons name="check-circle" size={19} color={theme.colors.primary} />}
                    </Pressable>
                    {categories?.map((category) => (
                      <Pressable
                        key={category.id}
                        style={({ pressed }) => [styles.categoryItem, selectedCategoryId === category.id && { backgroundColor: theme.colors.primaryContainer }, pressed && styles.pressed]}
                        onPress={() => {
                          setSelectedCategoryId(category.id);
                          setShowCategoryPicker(false);
                        }}
                      >
                        <CategoryIcon name={category.icon} color={category.color} size={17} style={styles.listCategoryIcon} />
                        <Text style={[styles.categoryItemText, { color: theme.colors.text }]}>{category.name}</Text>
                        {selectedCategoryId === category.id && <MaterialCommunityIcons name="check-circle" size={19} color={theme.colors.primary} />}
                      </Pressable>
                    ))}
                  </ScrollView>
                )}
                <View style={[styles.tipCard, { backgroundColor: theme.colors.primaryContainer }]}>
                  <MaterialCommunityIcons name="lightbulb-on-outline" size={19} color={theme.colors.primary} />
                  <Text style={[styles.tipText, { color: theme.colors.textSecondary }]}>
                    {selectedCategoryId === null
                      ? 'Your overall budget covers every expense for the month.'
                      : 'Category plans help you catch overspending before it adds up.'}
                  </Text>
                </View>
              </ScrollView>
              <AppButton
                label={isEditing ? 'Save budget changes' : 'Create budget'}
                icon={isEditing ? 'check' : 'plus'}
                onPress={handleSubmit}
                style={styles.submitButton}
              />
            </View>
          </KeyboardAvoidingView>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContainer: { maxHeight: '92%' },
  sheet: { maxHeight: '100%', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 30 },
  formScroll: { flexShrink: 1 },
  label: { fontSize: 10, lineHeight: 14, fontWeight: '800', letterSpacing: 1.2, marginBottom: 9, marginTop: 17, marginLeft: 2 },
  amountShell: { minHeight: 76, borderRadius: 21, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18 },
  currency: { fontSize: 28, fontWeight: '700', marginRight: 10 },
  amountInput: { flex: 1, fontSize: 32, lineHeight: 40, fontWeight: '800', letterSpacing: -0.8, paddingVertical: 13, fontVariant: ['tabular-nums'] },
  amountSuffix: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  selector: { minHeight: 65, borderRadius: 19, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 11 },
  selectorIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  selectorCategoryIcon: { width: 40, height: 40, borderRadius: 13 },
  selectorCopy: { flex: 1 },
  selectorLabel: { fontSize: 10, lineHeight: 14 },
  selectorText: { fontSize: 14, lineHeight: 19, fontWeight: '700', marginTop: 2 },
  inlinePicker: { borderRadius: 19, marginTop: 9, padding: 13 },
  yearNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingHorizontal: 7 },
  yearText: { fontSize: 18, fontWeight: '800' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  monthItem: { width: '23%', minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  monthText: { fontSize: 12, fontWeight: '700' },
  categoryList: { borderRadius: 19, marginTop: 9, padding: 7, maxHeight: 260 },
  categoryItem: { minHeight: 51, borderRadius: 13, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, gap: 10 },
  listCategoryIcon: { width: 32, height: 32, borderRadius: 11 },
  categoryItemText: { flex: 1, fontSize: 13, fontWeight: '600' },
  tipCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, borderRadius: 16, padding: 13, marginTop: 18 },
  tipText: { flex: 1, fontSize: 11, lineHeight: 17 },
  submitButton: { marginTop: 20 },
  pressed: { opacity: 0.65 },
});
