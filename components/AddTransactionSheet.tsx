import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { Calendar } from 'react-native-calendars';
import { useCategories, useCreateCategory } from '../hooks/useCategories';
import {
  useCreateLocalTransaction,
  useDeleteLocalTransaction,
  useUpdateLocalTransaction,
} from '../hooks/useLocalTransactions';
import { useDeleteTransaction } from '../hooks/useTransactions';
import { useDate } from '../contexts/DateContext';
import { useTheme } from '../contexts/ThemeContext';
import { useLocalBudgets } from '../hooks/useBudgets';
import { useCombinedSummary } from '../hooks/useCombinedTransactions';
import { useSettings } from '../contexts/SettingsContext';
import { getQueryTimeFormat } from '../lib/date-utils';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../lib/categoryVisuals';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { apiRequest } from '../lib/apiClient';
import CategoryIcon from './CategoryIcon';
import CalculatorSheet from './CalculatorSheet';
import { AppButton, FormInput, SheetHeader } from './ui';

interface AddTransactionSheetProps {
  isVisible: boolean;
  transactionType: 'expense' | 'income';
  onClose: () => void;
  transaction?: import('../hooks/useTransactions').TransactionWithCategory | null;
}

export default function AddTransactionSheet({
  isVisible,
  transactionType,
  onClose,
  transaction,
}: AddTransactionSheetProps) {
  const isEditMode = !!transaction;
  const { trackIncomeEnabled } = useSettings();
  const editingIncome = isEditMode && transaction?.category?.type === 'income';
  const effectiveType: 'expense' | 'income' =
    trackIncomeEnabled || editingIncome ? transactionType : 'expense';
  const isIncome = effectiveType === 'income';
  const { data: categories, isLoading: isCategoriesLoading } = useCategories(effectiveType);
  const createTransaction = useCreateLocalTransaction();
  const updateTransactionLocal = useUpdateLocalTransaction();
  const deleteTransaction = useDeleteTransaction();
  const deleteTransactionLocal = useDeleteLocalTransaction();
  const { currentDate } = useDate();
  const { theme } = useTheme();
  const createCategory = useCreateCategory();

  // Form state
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // UI state
  const [errors, setErrors] = useState({
    amount: '',
    categoryId: '',
  });
  const [showCalendar, setShowCalendar] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [calculatorVisible, setCalculatorVisible] = useState(false);

  // Note suggestions from transaction history (search index).
  const [suggestionsVisible, setSuggestionsVisible] = useState(false);
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);
  const [noteBlockY, setNoteBlockY] = useState(0);
  const suggestionRequestRef = useRef(0);

  useEffect(() => {
    const query = description.trim();
    if (!isVisible || !suggestionsVisible || query.length < 2) {
      setNoteSuggestions([]);
      return;
    }

    const requestId = ++suggestionRequestRef.current;
    const timer = setTimeout(async () => {
      try {
        const response = await apiRequest<{
          results?: Array<{ content?: { description?: string | null } }>;
        }>(
          'GET',
          `/api/search/transactions?query=${encodeURIComponent(query)}&limit=12`
        );

        if (suggestionRequestRef.current !== requestId) return;

        const seen = new Set<string>();
        const suggestions: string[] = [];
        for (const result of response.results || []) {
          const text = (result.content?.description || '').trim();
          const key = text.toLowerCase();
          if (!text || seen.has(key) || key === query.toLowerCase()) continue;
          seen.add(key);
          suggestions.push(text);
          if (suggestions.length >= 5) break;
        }
        setNoteSuggestions(suggestions);
      } catch (error) {
        if (suggestionRequestRef.current === requestId) {
          setNoteSuggestions([]);
        }
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [description, isVisible, suggestionsVisible]);

  // Keep the input and its suggestions visible together above the keyboard.
  useEffect(() => {
    if (!suggestionsVisible || noteSuggestions.length === 0) return;
    const timer = setTimeout(() => {
      formScrollRef.current?.scrollTo({ y: Math.max(0, noteBlockY - 20), animated: true });
    }, 90);
    return () => clearTimeout(timer);
  }, [suggestionsVisible, noteSuggestions.length, noteBlockY]);

  // New category form state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState(CATEGORY_COLORS[0]);
  const [newCategoryIcon, setNewCategoryIcon] = useState(CATEGORY_ICONS[0].name);
  const [addCategoryError, setAddCategoryError] = useState('');
  const formScrollRef = useRef<ScrollView>(null);

  const revealFocusedField = (focus: 'start' | 'end') => {
    setTimeout(() => {
      if (focus === 'end') formScrollRef.current?.scrollToEnd({ animated: true });
      else formScrollRef.current?.scrollTo({ y: 0, animated: true });
    }, Platform.OS === 'android' ? 320 : 120);
  };

  // Budget tracking calculations
  const parsedDate = new Date(date);
  const txMonth = parsedDate.getMonth() + 1;
  const txYear = parsedDate.getFullYear();

  const { data: budgets } = useLocalBudgets(txMonth, txYear);

  const startDate = new Date(txYear, txMonth - 1, 1);
  const endDate = new Date(txYear, txMonth, 0);
  const startQuery = getQueryTimeFormat(startDate);
  const endQuery = getQueryTimeFormat(endDate);
  const { data: summary } = useCombinedSummary('month', startQuery, endQuery);

  // Calculate if adding/editing this expense will exceed budget
  let budgetWarning: string | null = null;
  let isOverBudgetForSave = false;

  if (effectiveType === 'expense' && amount && !isNaN(parseFloat(amount)) && parseFloat(amount) > 0 && budgets && summary) {
    const numAmount = parseFloat(amount);
    const overallBudget = budgets.find((b) => b.categoryId === null);
    const categoryBudget = categoryId ? budgets.find((b) => b.categoryId?.toString() === categoryId) : null;
    const selectedCategoryName = categories?.find(c => c.id.toString() === categoryId)?.name || 'the selected category';

    let totalSpentAlready = 0;
    let categorySpentAlready = 0;

    if (summary.categoryData) {
      for (const cat of summary.categoryData) {
        if (cat.type === 'expense') {
          totalSpentAlready += cat.amount;
          if (cat.id.toString() === categoryId) {
            categorySpentAlready = cat.amount;
          }
        }
      }
    }

    // Adjust spent amounts if editing the same transaction in the same month
    if (isEditMode && transaction && new Date(transaction.date).getMonth() + 1 === txMonth && new Date(transaction.date).getFullYear() === txYear && transaction.category?.type === 'expense') {
      if (transaction.categoryId.toString() === categoryId) {
        categorySpentAlready -= transaction.amount;
      }
      totalSpentAlready -= transaction.amount;
    }

    // Check category budget first as it's more specific
    if (categoryBudget && categorySpentAlready + numAmount > categoryBudget.amount) {
      isOverBudgetForSave = true;
      budgetWarning = `This will exceed your ${selectedCategoryName} budget for this month.`;
    } else if (overallBudget && totalSpentAlready + numAmount > overallBudget.amount) {
      isOverBudgetForSave = true;
      budgetWarning = 'This will exceed your overall monthly budget.';
    }
  }

  // Prefill form in edit mode
  useEffect(() => {
    if (isVisible) {
      if (isEditMode && transaction) {
        setAmount(transaction.amount.toString());
        setCategoryId(transaction.categoryId.toString());
        setDescription(transaction.description || '');
        setDate(format(new Date(transaction.date), 'yyyy-MM-dd'));
      } else {
        setAmount('');
        setCategoryId('');
        setDescription('');
        setDate(format(currentDate, 'yyyy-MM-dd'));
      }
      setErrors({ amount: '', categoryId: '' });
    }
  }, [isVisible, effectiveType, isEditMode, transaction, currentDate]);

  const executeSave = () => {
    // Close modal immediately for instant feedback
    onClose();

    // Save in background (non-blocking)
    try {
      if (isEditMode && transaction) {
        updateTransactionLocal.mutate({
          localId: (transaction as any)._localId,
          serverId: transaction.id,
          updates: {
            amount: parseFloat(amount),
            categoryId: parseInt(categoryId),
            description: description || undefined,
            date: date,
          }
        });
      } else {
        // Save locally first - happens in background
        createTransaction.mutate({
          amount: parseFloat(amount),
          categoryId: parseInt(categoryId),
          description: description || undefined,
          date: date,
        });
      }
    } catch (error) {
      console.error('Error saving transaction:', error);
    }
  };

  const handleSubmit = async () => {
    // Validate form
    const newErrors = { amount: '', categoryId: '' };
    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      newErrors.amount = 'Amount is required and must be a positive number';
    }
    if (!categoryId) {
      newErrors.categoryId = 'Category is required';
    }
    setErrors(newErrors);
    if (newErrors.amount || newErrors.categoryId) return;

    // Intercept if over budget
    if (isOverBudgetForSave) {
      Alert.alert(
        'Budget Exceeded',
        'This transaction will exceed your monthly budget. Do you still want to save it?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save Anyway', style: 'destructive', onPress: executeSave }
        ]
      );
    } else {
      executeSave();
    }
  };

  const handleDelete = async () => {
    if (!transaction) return;
    try {
      const localId = (transaction as any)._localId;
      if (localId) {
        // This transaction exists in local SQLite, delete it locally (which also triggers the background API delete if synced)
        await deleteTransactionLocal.mutateAsync(localId);
      } else {
        // Purely remote transaction, hit the standard API delete
        await deleteTransaction.mutateAsync(transaction.id);
      }
      onClose();
    } catch (error) {
      console.error('Error deleting transaction:', error);
    }
  };

  // Add category handler (call SettingsScreen's logic for creating a category)
  const handleAddCategory = () => {
    if (!newCategoryName.trim()) {
      setAddCategoryError('Category name is required');
      return;
    }
    try {
      createCategory.mutate({
        name: newCategoryName,
        type: effectiveType,
        color: newCategoryColor,
        icon: newCategoryIcon,
      }, {
        // onSuccess callback to select the new category
        onSuccess: (data: { id?: number }) => {
          // Try to set the new category as selected
          if (data && data.id) {
            setCategoryId(data.id.toString());
          } else if (categories && categories.length > 0) {
            // Fallback: select the last category (assuming it's appended)
            setCategoryId(categories[categories.length - 1].id.toString());
          }
        }
      });
      setShowAddCategory(false);
      setShowCategoryPicker(false);
      setNewCategoryName('');
      setAddCategoryError('');
    } catch (e) {
      setAddCategoryError('Failed to add category.');
    }
  };

  const typeLabel = isIncome ? 'Income' : 'Expense';
  const typeColor = isIncome ? theme.colors.success : theme.colors.primary;
  const typeSoftColor = isIncome ? theme.colors.successSoft : theme.colors.primaryContainer;
  const selectedCategory = categories?.find((category) => category.id.toString() === categoryId);
  const availableColors = CATEGORY_COLORS.includes(newCategoryColor)
    ? CATEGORY_COLORS
    : [newCategoryColor, ...CATEGORY_COLORS];
  const isDeleting = deleteTransaction.isPending || deleteTransactionLocal.isPending;
  const keyboardHeight = useKeyboardHeight();

  // Hide the history panel when the keyboard is dismissed (e.g. Android back).

  const handleSheetBack = () => {
    if (showCategoryPicker) {
      setShowCategoryPicker(false);
      return;
    }
    if (showAddCategory) {
      setShowAddCategory(false);
      return;
    }
    if (showCalendar) {
      setShowCalendar(false);
      return;
    }
    if (keyboardHeight > 0 || Keyboard.isVisible?.()) {
      Keyboard.dismiss();
      setSuggestionsVisible(false);
      return;
    }
    if (suggestionsVisible) {
      setSuggestionsVisible(false);
      return;
    }
    onClose();
  };

  const renderFieldError = (message: string) => (
    <View style={styles.fieldErrorRow} accessibilityLiveRegion="polite">
      <MaterialCommunityIcons name="alert-circle-outline" size={15} color={theme.colors.danger} />
      <Text style={[styles.fieldErrorText, { color: theme.colors.danger }]}>{message}</Text>
    </View>
  );

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleSheetBack}
    >
      <SafeAreaView
        edges={['top']}
        style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop }]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.keyboardContainer, { paddingBottom: keyboardHeight }]}
        >
          <SafeAreaView
            edges={['bottom']}
            style={[styles.sheet, { backgroundColor: theme.colors.surface }]}
          >
            <View style={styles.headerContent}>
              <SheetHeader
                title={`${isEditMode ? 'Edit' : 'Add'} ${typeLabel.toLowerCase()}`}
                subtitle={isEditMode
                  ? 'Update the details and keep your activity accurate.'
                  : isIncome
                    ? 'Record money coming in, one detail at a time.'
                    : 'A clear record of where your money went.'}
                onClose={onClose}
              />
            </View>

            <ScrollView
              ref={formScrollRef}
              style={styles.formScroll}
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
              automaticallyAdjustKeyboardInsets
              showsVerticalScrollIndicator={false}
            >
              <View
                style={[
                  styles.amountCard,
                  {
                    backgroundColor: typeSoftColor,
                    borderColor: errors.amount ? theme.colors.danger : typeSoftColor,
                  },
                ]}
              >
                <View style={styles.amountMetaRow}>
                  <View style={[styles.typeBadge, { backgroundColor: theme.colors.surface }]}>
                    <MaterialCommunityIcons
                      name={isIncome ? 'arrow-down-left' : 'arrow-up-right'}
                      size={16}
                      color={typeColor}
                    />
                    <Text style={[styles.typeBadgeText, { color: typeColor }]}>{typeLabel}</Text>
                  </View>
                  <Text style={[styles.currencyCode, { color: theme.colors.textSecondary }]}>INR</Text>
                </View>
                <View style={styles.amountInputRow}>
                  <Text style={[styles.currencySymbol, { color: typeColor }]}>₹</Text>
                  <TextInput
                    style={[styles.amountInput, { color: theme.colors.text }]}
                    placeholder="0.00"
                    placeholderTextColor={theme.colors.placeholder}
                    selectionColor={typeColor}
                    value={amount}
                    onChangeText={setAmount}
                    onFocus={() => revealFocusedField('start')}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    accessibilityLabel={`${typeLabel} amount in Indian rupees`}
                    accessibilityHint="Enter an amount greater than zero"
                  />
                  <Pressable
                    onPress={() => {
                      Keyboard.dismiss();
                      setCalculatorVisible(true);
                    }}
                    style={({ pressed }) => [
                      styles.calculatorButton,
                      { backgroundColor: theme.colors.surface },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Open amount calculator"
                    hitSlop={6}
                  >
                    <MaterialCommunityIcons
                      name="calculator-variant-outline"
                      size={22}
                      color={typeColor}
                    />
                  </Pressable>
                </View>
              </View>
              {!!errors.amount && renderFieldError(errors.amount)}

              <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>TRANSACTION DETAILS</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={selectedCategory ? `Category: ${selectedCategory.name}. Change category` : 'Select a category'}
                accessibilityState={{ expanded: showCategoryPicker }}
                onPress={() => {
                  Keyboard.dismiss();
                  setShowCategoryPicker(true);
                }}
                style={({ pressed }) => [
                  styles.selector,
                  {
                    backgroundColor: theme.colors.surfaceVariant,
                    borderColor: errors.categoryId ? theme.colors.danger : theme.colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                {selectedCategory ? (
                  <CategoryIcon
                    name={selectedCategory.icon}
                    color={selectedCategory.color}
                    size={19}
                    style={styles.selectorCategoryIcon}
                  />
                ) : (
                  <View style={[styles.selectorIcon, { backgroundColor: typeSoftColor }]}>
                    <MaterialCommunityIcons name="shape-outline" size={21} color={typeColor} />
                  </View>
                )}
                <View style={styles.selectorCopy}>
                  <Text style={[styles.selectorLabel, { color: theme.colors.textSecondary }]}>Category</Text>
                  <Text
                    style={[styles.selectorValue, { color: selectedCategory ? theme.colors.text : theme.colors.placeholder }]}
                    numberOfLines={1}
                  >
                    {selectedCategory?.name || 'Choose a category'}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-down" size={21} color={theme.colors.placeholder} />
              </Pressable>
              {!!errors.categoryId && renderFieldError(errors.categoryId)}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Date: ${format(new Date(date), 'MMMM d, yyyy')}. Change date`}
                accessibilityState={{ expanded: showCalendar }}
                onPress={() => {
                  Keyboard.dismiss();
                  setShowCalendar(true);
                }}
                style={({ pressed }) => [
                  styles.selector,
                  styles.dateSelector,
                  { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border },
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.selectorIcon, { backgroundColor: typeSoftColor }]}>
                  <MaterialCommunityIcons name="calendar-blank-outline" size={21} color={typeColor} />
                </View>
                <View style={styles.selectorCopy}>
                  <Text style={[styles.selectorLabel, { color: theme.colors.textSecondary }]}>Date</Text>
                  <Text style={[styles.selectorValue, { color: theme.colors.text }]}>
                    {format(new Date(date), 'MMMM d, yyyy')}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={21} color={theme.colors.placeholder} />
              </Pressable>

              <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>NOTE (OPTIONAL)</Text>
              <View
                onLayout={(event) => setNoteBlockY(event.nativeEvent.layout.y)}
                style={[
                  styles.noteShell,
                  { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border },
                ]}
              >
                <TextInput
                  style={[styles.noteInput, { color: theme.colors.text }]}
                  placeholder={isIncome ? 'e.g. Salary, refund, or a gift' : 'e.g. Lunch with friends'}
                  placeholderTextColor={theme.colors.placeholder}
                  selectionColor={typeColor}
                  value={description}
                  onChangeText={(text) => {
                    setDescription(text);
                    setSuggestionsVisible(text.trim().length >= 2);
                  }}
                  onFocus={() => {
                    revealFocusedField('end');
                  }}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  accessibilityLabel="Note (optional)"
                />

                {suggestionsVisible && noteSuggestions.length > 0 ? (
                  <View
                    style={[
                      styles.suggestionPanel,
                      { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}
                  >
                    <View style={styles.suggestionHeader}>
                      <Text style={[styles.suggestionHeaderText, { color: theme.colors.textSecondary }]}>
                        RECENT NOTES
                      </Text>
                      <Pressable
                        onPress={() => setSuggestionsVisible(false)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Hide note suggestions"
                      >
                        <MaterialCommunityIcons
                          name="close"
                          size={15}
                          color={theme.colors.textSecondary}
                        />
                      </Pressable>
                    </View>
                    <View style={styles.suggestionList}>
                      {noteSuggestions.map((suggestion, index) => (
                        <Pressable
                          key={suggestion}
                          onPress={() => {
                            setDescription(suggestion);
                            setSuggestionsVisible(false);
                            setNoteSuggestions([]);
                            Keyboard.dismiss();
                          }}
                          style={({ pressed }) => [
                            styles.suggestionRow,
                            index > 0 && {
                              borderTopWidth: StyleSheet.hairlineWidth,
                              borderTopColor: theme.colors.border,
                            },
                            pressed && styles.pressed,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Use note: ${suggestion}`}
                        >
                          <MaterialCommunityIcons
                            name="history"
                            size={15}
                            color={theme.colors.textSecondary}
                          />
                          <Text
                            numberOfLines={1}
                            style={[styles.suggestionText, { color: theme.colors.text }]}
                          >
                            {suggestion}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>

              {budgetWarning && !errors.amount && !errors.categoryId ? (
                <View
                  accessibilityLiveRegion="polite"
                  style={[styles.warningBanner, { backgroundColor: theme.colors.warningSoft }]}
                >
                  <MaterialCommunityIcons name="alert-outline" size={21} color={theme.colors.warning} />
                  <View style={styles.warningCopy}>
                    <Text style={[styles.warningTitle, { color: theme.colors.warning }]}>Budget warning</Text>
                    <Text style={[styles.warningText, { color: theme.colors.warning }]}>{budgetWarning}</Text>
                  </View>
                </View>
              ) : null}
            </ScrollView>

            <View style={[styles.footer, { borderTopColor: theme.colors.border }]}>
              {isEditMode ? (
                <View style={styles.editActions}>
                  <AppButton
                    label="Delete"
                    variant="danger"
                    onPress={handleDelete}
                    disabled={isDeleting}
                    loading={isDeleting}
                    style={styles.deleteAction}
                  />
                  <AppButton
                    label="Save"
                    icon="check"
                    onPress={handleSubmit}
                    disabled={updateTransactionLocal.isPending}
                    loading={updateTransactionLocal.isPending}
                    style={[
                      styles.saveAction,
                      { backgroundColor: typeColor, borderColor: typeColor },
                    ]}
                  />
                </View>
              ) : (
                <AppButton
                  label={`Save ${typeLabel.toLowerCase()}`}
                  icon="check"
                  onPress={handleSubmit}
                  disabled={createTransaction.isPending}
                  loading={createTransaction.isPending}
                  style={{ backgroundColor: typeColor, borderColor: typeColor }}
                />
              )}
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <CalculatorSheet
        isVisible={calculatorVisible}
        initialValue={amount}
        onClose={() => setCalculatorVisible(false)}
        onApply={(value) => {
          setAmount(value);
          setErrors(previous => ({ ...previous, amount: '' }));
        }}
      />

      {/* Category Picker Modal */}
      <Modal
        visible={showCategoryPicker}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowCategoryPicker(false)}
      >
        <SafeAreaView
          edges={['top']}
          style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop }]}
        >
          <SafeAreaView
            edges={['bottom']}
            style={[styles.pickerSheet, { backgroundColor: theme.colors.surface }]}
          >
            <View style={styles.headerContent}>
              <SheetHeader
                title="Choose a category"
                subtitle={`Choose where this ${effectiveType} belongs.`}
                onClose={() => setShowCategoryPicker(false)}
              />
            </View>
            <ScrollView
              style={styles.pickerList}
              contentContainerStyle={styles.pickerListContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {isCategoriesLoading ? (
                <View style={styles.pickerState}>
                  <ActivityIndicator size="large" color={theme.colors.primary} />
                  <Text style={[styles.pickerStateText, { color: theme.colors.textSecondary }]}>Loading categories...</Text>
                </View>
              ) : !categories || categories.length === 0 ? (
                <View style={styles.pickerState}>
                  <View style={[styles.emptyStateIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                    <MaterialCommunityIcons name="plus-circle-outline" size={28} color={theme.colors.primary} />
                  </View>
                  <Text style={[styles.pickerStateTitle, { color: theme.colors.text }]}>No categories yet</Text>
                  <Text style={[styles.pickerStateText, { color: theme.colors.textSecondary }]}>Create one below to organize this transaction.</Text>
                </View>
              ) : (
                categories
                  .filter(category => category.type === effectiveType)
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((category) => {
                    const selected = category.id.toString() === categoryId;
                    return (
                      <Pressable
                        key={category.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${category.name}${selected ? ', selected' : ''}`}
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [
                          styles.categoryPickerItem,
                          {
                            backgroundColor: selected ? theme.colors.primaryContainer : 'transparent',
                            borderColor: selected ? theme.colors.primary : 'transparent',
                          },
                          pressed && styles.pressed,
                        ]}
                        onPress={() => {
                          setCategoryId(category.id.toString());
                          setShowCategoryPicker(false);
                        }}
                      >
                        <CategoryIcon
                          name={category.icon}
                          color={category.color}
                          size={19}
                          style={styles.pickerCategoryIcon}
                        />
                        <Text style={[styles.categoryPickerText, { color: theme.colors.text }]} numberOfLines={1}>
                          {category.name}
                        </Text>
                        {selected && (
                          <MaterialCommunityIcons name="check-circle" size={21} color={theme.colors.primary} />
                        )}
                      </Pressable>
                    );
                  })
              )}
            </ScrollView>
            <View style={[styles.pickerFooter, { borderTopColor: theme.colors.border }]}>
              <AppButton
                label="Add category"
                icon="plus"
                variant="secondary"
                onPress={() => setShowAddCategory(true)}
              />
            </View>
          </SafeAreaView>
        </SafeAreaView>
      </Modal>

      {/* Add Category Modal */}
      <Modal
        visible={showAddCategory}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowAddCategory(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop, paddingBottom: keyboardHeight }]}
        >
          <SafeAreaView
            edges={['bottom']}
            style={[styles.editorSheet, { backgroundColor: theme.colors.surface }]}
          >
            <View style={styles.headerContent}>
              <SheetHeader
                title="New category"
                subtitle="Choose a name and a look you will recognize at a glance."
                onClose={() => setShowAddCategory(false)}
              />
            </View>
            <ScrollView
              style={styles.editorScroll}
              contentContainerStyle={styles.editorContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={[styles.previewCard, { backgroundColor: theme.colors.surfaceVariant }]}>
                <CategoryIcon name={newCategoryIcon} color={newCategoryColor} size={22} />
                <View style={styles.previewCopy}>
                  <Text style={[styles.previewName, { color: theme.colors.text }]} numberOfLines={1}>
                    {newCategoryName.trim() || 'Your category'}
                  </Text>
                  <Text style={[styles.previewType, { color: theme.colors.textSecondary }]}>{typeLabel} category</Text>
                </View>
                <Text style={[styles.previewLabel, { color: theme.colors.placeholder }]}>PREVIEW</Text>
              </View>

              <FormInput
                label="Category name"
                icon="tag-outline"
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder="e.g. Weekend plans"
                placeholderTextColor={theme.colors.placeholder}
                selectionColor={theme.colors.primary}
                autoCapitalize="words"
                error={addCategoryError}
                accessibilityLabel="Category name"
              />

              <Text style={[styles.pickerLabel, { color: theme.colors.text }]}>Color</Text>
              <View style={styles.colorGrid}>
                {availableColors.map((color) => {
                  const selected = newCategoryColor === color;
                  return (
                    <Pressable
                      key={color}
                      accessibilityRole="button"
                      accessibilityLabel={`Choose category color ${color}`}
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.colorOption,
                        {
                          backgroundColor: color,
                          borderColor: selected ? theme.colors.text : 'transparent',
                        },
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setNewCategoryColor(color)}
                    >
                      {selected && <MaterialCommunityIcons name="check" size={20} color="#FFFFFF" />}
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.pickerLabel, { color: theme.colors.text }]}>Icon</Text>
              <View style={styles.iconGrid}>
                {CATEGORY_ICONS.map((icon) => {
                  const selected = newCategoryIcon === icon.name;
                  return (
                    <Pressable
                      key={icon.name}
                      accessibilityRole="button"
                      accessibilityLabel={`Choose ${icon.label} icon`}
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.iconOption,
                        {
                          backgroundColor: selected ? theme.colors.primaryContainer : theme.colors.surfaceVariant,
                          borderColor: selected ? theme.colors.primary : 'transparent',
                        },
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setNewCategoryIcon(icon.name)}
                    >
                      <CategoryIcon
                        name={icon.name}
                        color={selected ? newCategoryColor : theme.colors.placeholder}
                        size={20}
                        style={styles.pickerIcon}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            <View style={[styles.editorActions, { borderTopColor: theme.colors.border }]}>
              <AppButton
                label="Cancel"
                variant="ghost"
                onPress={() => setShowAddCategory(false)}
                style={styles.cancelEditorButton}
              />
              <AppButton
                label="Create"
                icon="check"
                onPress={handleAddCategory}
                loading={createCategory.isPending}
                style={styles.createEditorButton}
              />
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Calendar Modal */}
      <Modal
        visible={showCalendar}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowCalendar(false)}
      >
        <SafeAreaView
          edges={['top']}
          style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop }]}
        >
          <SafeAreaView
            edges={['bottom']}
            style={[styles.calendarSheet, { backgroundColor: theme.colors.surface }]}
          >
            <View style={styles.headerContent}>
              <SheetHeader
                title="Choose a date"
                subtitle="Select the day this transaction took place."
                onClose={() => setShowCalendar(false)}
              />
            </View>
            <ScrollView
              style={styles.calendarScroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Calendar
                current={date}
                onDayPress={(day: { dateString: string }) => {
                  setDate(day.dateString);
                  setShowCalendar(false);
                }}
                markedDates={{
                  [date]: { selected: true, selectedColor: theme.colors.primary }
                }}
                theme={{
                  backgroundColor: theme.colors.surface,
                  calendarBackground: theme.colors.surface,
                  textSectionTitleColor: theme.colors.textSecondary,
                  selectedDayBackgroundColor: theme.colors.primary,
                  selectedDayTextColor: theme.colors.onPrimary,
                  todayTextColor: theme.colors.primary,
                  dayTextColor: theme.colors.text,
                  textDisabledColor: theme.colors.placeholder,
                  dotColor: theme.colors.primary,
                  selectedDotColor: theme.colors.onPrimary,
                  arrowColor: theme.colors.primary,
                  monthTextColor: theme.colors.text,
                  indicatorColor: theme.colors.primary,
                  textDayFontWeight: '500',
                  textMonthFontWeight: '700',
                  textDayHeaderFontWeight: '600',
                  textDayFontSize: 15,
                  textMonthFontSize: 18,
                  textDayHeaderFontSize: 12,
                }}
                style={styles.calendar}
              />
            </ScrollView>
            <View style={[styles.calendarFooter, { borderTopColor: theme.colors.border }]}>
              <AppButton
                label="Cancel"
                variant="secondary"
                onPress={() => setShowCalendar(false)}
              />
            </View>
          </SafeAreaView>
        </SafeAreaView>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  keyboardContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '94%',
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
  },
  headerContent: {
    paddingHorizontal: 22,
  },
  formScroll: {
    flexShrink: 1,
  },
  formContent: {
    paddingHorizontal: 22,
    paddingBottom: 24,
  },
  amountCard: {
    borderRadius: 24,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 8,
  },
  amountMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  typeBadge: {
    minHeight: 32,
    borderRadius: 11,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  typeBadgeText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
  },
  currencyCode: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  amountInputRow: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
  },
  currencySymbol: {
    fontSize: 30,
    lineHeight: 40,
    fontWeight: '700',
    marginRight: 10,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,    fontSize: 38,
    lineHeight: 48,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  calculatorButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  fieldErrorRow: {
    marginTop: 7,
    marginHorizontal: 3,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  fieldErrorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  sectionLabel: {
    marginTop: 18,
    marginBottom: 9,
    marginLeft: 2,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1.15,
  },
  selector: {
    minHeight: 70,
    borderRadius: 19,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  dateSelector: {
    marginTop: 10,
  },
  selectorIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectorCategoryIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
  },
  selectorCopy: {
    flex: 1,
    minWidth: 0,
  },
  selectorLabel: {
    fontSize: 11,
    lineHeight: 15,
  },
  selectorValue: {
    marginTop: 2,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  noteShell: {
    minHeight: 104,
    borderRadius: 19,
    borderWidth: 1,
    overflow: 'hidden',
  },
  noteInput: {
    minHeight: 102,
    paddingHorizontal: 15,
    paddingVertical: 13,
    fontSize: 15,
    lineHeight: 22,
  },
  suggestionPanel: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  suggestionHeaderText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  suggestionList: {
    paddingBottom: 2,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  suggestionText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
  },
  warningBanner: {
    marginTop: 16,
    borderRadius: 17,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  warningCopy: {
    flex: 1,
  },
  warningTitle: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
  },
  warningText: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 18,
  },
  editActions: {
    flexDirection: 'row',
    gap: 10,
  },
  deleteAction: {
    flex: 0.9,
  },
  saveAction: {
    flex: 1.1,
  },
  pickerSheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '84%',
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
  },
  pickerList: {
    flexShrink: 1,
  },
  pickerListContent: {
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  pickerState: {
    minHeight: 190,
    paddingHorizontal: 28,
    paddingVertical: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerStateTitle: {
    marginTop: 13,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '800',
  },
  pickerStateText: {
    marginTop: 10,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  emptyStateIcon: {
    width: 56,
    height: 56,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryPickerItem: {
    minHeight: 62,
    marginBottom: 4,
    borderRadius: 17,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  pickerCategoryIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
  },
  categoryPickerText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  pickerFooter: {
    borderTopWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 18,
  },
  editorSheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '94%',
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
  },
  editorScroll: {
    flexShrink: 1,
  },
  editorContent: {
    paddingHorizontal: 22,
    paddingBottom: 20,
  },
  previewCard: {
    marginBottom: 20,
    borderRadius: 19,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewCopy: {
    flex: 1,
    minWidth: 0,
    marginLeft: 12,
    marginRight: 8,
  },
  previewName: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  previewType: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 15,
  },
  previewLabel: {
    fontSize: 8,
    lineHeight: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  pickerLabel: {
    marginTop: 3,
    marginBottom: 12,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  colorGrid: {
    marginBottom: 25,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorOption: {
    width: 46,
    height: 46,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  iconOption: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  editorActions: {
    borderTopWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 18,
    flexDirection: 'row',
    gap: 10,
  },
  cancelEditorButton: {
    flex: 0.85,
  },
  createEditorButton: {
    flex: 1.15,
  },
  calendarSheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '92%',
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
  },
  calendarScroll: {
    flexShrink: 1,
  },
  calendar: {
    marginHorizontal: 14,
    marginBottom: 18,
    borderRadius: 20,
    overflow: 'hidden',
  },
  calendarFooter: {
    borderTopWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 18,
  },
  pressed: {
    opacity: 0.62,
  },
});
