import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../components/Header';
import CategoryIcon from '../components/CategoryIcon';
import { AppButton, FormInput, IconButton, SheetHeader } from '../components/ui';
import { useCategories, useCreateCategory, useDeleteCategory, useUpdateCategory, Category } from '../hooks/useCategories';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../lib/categoryVisuals';
import { useTheme } from '../contexts/ThemeContext';

export default function CategoriesScreen() {
  const { theme } = useTheme();
  const { data: categories, isLoading } = useCategories();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const [dialogVisible, setDialogVisible] = useState(false);
  const [currentTab, setCurrentTab] = useState<'expense' | 'income'>('expense');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [selectedColor, setSelectedColor] = useState(CATEGORY_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState(CATEGORY_ICONS[0].name);

  const expenseCategories = categories?.filter((category) => category.type === 'expense').sort((a, b) => a.name.localeCompare(b.name)) || [];
  const incomeCategories = categories?.filter((category) => category.type === 'income').sort((a, b) => a.name.localeCompare(b.name)) || [];
  const displayedCategories = currentTab === 'expense' ? expenseCategories : incomeCategories;
  const availableColors = selectedColor && !CATEGORY_COLORS.includes(selectedColor) ? [selectedColor, ...CATEGORY_COLORS] : CATEGORY_COLORS;

  const handleAddCategory = () => {
    setEditingCategory(null);
    setCategoryName('');
    setSelectedColor(CATEGORY_COLORS[0]);
    setSelectedIcon(CATEGORY_ICONS[0].name);
    setDialogVisible(true);
  };

  const handleEditCategory = (category: Category) => {
    setEditingCategory(category);
    setCategoryName(category.name);
    setSelectedColor(category.color);
    setSelectedIcon(category.icon);
    setDialogVisible(true);
  };

  const handleDeleteCategory = (id: number) => {
    Alert.alert('Delete this category?', 'This cannot be undone. Existing transactions may need to be reassigned.', [
      { text: 'Keep category', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteCategory.mutate(id) },
    ]);
  };

  const handleSaveCategory = () => {
    if (!categoryName.trim()) {
      Alert.alert('Name required', 'Give this category a recognizable name.');
      return;
    }
    if (editingCategory) {
      updateCategory.mutate({ id: editingCategory.id, name: categoryName.trim(), color: selectedColor, icon: selectedIcon });
    } else {
      createCategory.mutate({ name: categoryName.trim(), type: currentTab, color: selectedColor, icon: selectedIcon });
    }
    setDialogVisible(false);
  };

  const renderCategory = ({ item: category }: { item: Category }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${category.name}`}
      onPress={() => handleEditCategory(category)}
      style={({ pressed }) => [
        styles.categoryCard,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        pressed && styles.pressed,
      ]}
    >
      <CategoryIcon name={category.icon} color={category.color} size={21} />
      <View style={styles.categoryCopy}>
        <View style={styles.nameRow}>
          <Text style={[styles.categoryName, { color: theme.colors.text }]} numberOfLines={1}>{category.name}</Text>
          {category.isDefault && (
            <View style={[styles.defaultBadge, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Text style={[styles.defaultText, { color: theme.colors.textSecondary }]}>Core</Text>
            </View>
          )}
        </View>
        <Text style={[styles.categoryType, { color: theme.colors.textSecondary }]}>
          {category.type === 'income' ? 'Income category' : 'Expense category'}
        </Text>
      </View>
      <View style={styles.categoryActions}>
        <IconButton icon="pencil-outline" accessibilityLabel={`Edit ${category.name}`} onPress={() => handleEditCategory(category)} size={18} style={styles.actionButton} />
        {!category.isDefault && (
          <IconButton icon="delete-outline" accessibilityLabel={`Delete ${category.name}`} onPress={() => handleDeleteCategory(category.id)} size={18} color={theme.colors.danger} backgroundColor={theme.colors.dangerSoft} style={styles.actionButton} />
        )}
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <Header showBackButton title="Categories" subtitle="Make every transaction feel organized." />
      <FlatList
        data={displayedCategories}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderCategory}
        ListHeaderComponent={
          <>
            <View style={[styles.tabs, { backgroundColor: theme.colors.surfaceVariant }]}>
              {(['expense', 'income'] as const).map((tab) => {
                const active = currentTab === tab;
                const count = tab === 'expense' ? expenseCategories.length : incomeCategories.length;
                return (
                  <Pressable
                    key={tab}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => setCurrentTab(tab)}
                    style={({ pressed }) => [
                      styles.tab,
                      active && { backgroundColor: theme.colors.surface, shadowColor: theme.colors.text },
                      pressed && !active && styles.pressed,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={tab === 'expense' ? 'arrow-up-right' : 'arrow-down-left'}
                      size={17}
                      color={active ? theme.colors.primary : theme.colors.placeholder}
                    />
                    <Text style={[styles.tabText, { color: active ? theme.colors.primary : theme.colors.textSecondary }]}>
                      {tab === 'expense' ? 'Expenses' : 'Income'}
                    </Text>
                    <View style={[styles.tabCount, { backgroundColor: active ? theme.colors.primaryContainer : theme.colors.surface }]}>
                      <Text style={[styles.tabCountText, { color: active ? theme.colors.primary : theme.colors.textSecondary }]}>{count}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionCopy}>
                <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{currentTab === 'expense' ? 'Expense' : 'Income'} collection</Text>
                <Text style={[styles.sectionSubtitle, { color: theme.colors.textSecondary }]}>Tap any category to personalize it</Text>
              </View>
              <IconButton icon="plus" accessibilityLabel="Add category" onPress={handleAddCategory} color={theme.colors.onPrimary} backgroundColor={theme.colors.primary} />
            </View>
          </>
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.loadingState}><ActivityIndicator size="large" color={theme.colors.primary} /></View>
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <View style={[styles.emptyIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                <MaterialCommunityIcons name="shape-plus" size={31} color={theme.colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>Start your collection</Text>
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>Add a custom {currentTab} category to make Frugify feel like yours.</Text>
              <AppButton label="Add category" icon="plus" compact onPress={handleAddCategory} style={styles.emptyButton} />
            </View>
          )
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <Modal visible={dialogVisible} transparent animationType="slide" onRequestClose={() => setDialogVisible(false)}>
        <KeyboardAvoidingView
          style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.editorSheet, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.editorHeader}>
              <SheetHeader
                title={editingCategory ? 'Edit category' : 'New category'}
                subtitle="Choose a name and a look you will recognize at a glance."
                onClose={() => setDialogVisible(false)}
              />
            </View>
            <ScrollView style={styles.editorScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.editorContent}>
              <View style={[styles.previewCard, { backgroundColor: theme.colors.surfaceVariant }]}>
                <CategoryIcon name={selectedIcon} color={selectedColor} size={23} />
                <View style={styles.previewCopy}>
                  <Text style={[styles.previewName, { color: theme.colors.text }]} numberOfLines={1}>{categoryName.trim() || 'Your category'}</Text>
                  <Text style={[styles.previewType, { color: theme.colors.textSecondary }]}>{currentTab === 'expense' ? 'Expense category' : 'Income category'}</Text>
                </View>
                <Text style={[styles.previewLabel, { color: theme.colors.placeholder }]}>PREVIEW</Text>
              </View>

              <FormInput
                label="Category name"
                icon="tag-outline"
                value={categoryName}
                onChangeText={setCategoryName}
                placeholder="e.g. Weekend plans"
                autoCapitalize="words"
                maxLength={40}
              />

              <Text style={[styles.pickerLabel, { color: theme.colors.text }]}>Color</Text>
              <View style={styles.colorGrid}>
                {availableColors.map((color) => {
                  const selected = selectedColor === color;
                  return (
                    <Pressable
                      key={color}
                      accessibilityRole="button"
                      accessibilityLabel={`Choose color ${color}`}
                      accessibilityState={{ selected }}
                      hitSlop={3}
                      style={({ pressed }) => [
                        styles.colorOption,
                        { backgroundColor: color, borderColor: selected ? theme.colors.text : 'transparent' },
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setSelectedColor(color)}
                    >
                      {selected && <MaterialCommunityIcons name="check" size={19} color="#FFFFFF" />}
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.pickerLabel, { color: theme.colors.text }]}>Icon</Text>
              <View style={styles.iconGrid}>
                {CATEGORY_ICONS.map((icon) => {
                  const selected = selectedIcon === icon.name;
                  return (
                    <Pressable
                      key={icon.name}
                      accessibilityRole="button"
                      accessibilityLabel={icon.label}
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.iconOption,
                        {
                          backgroundColor: selected ? theme.colors.primaryContainer : theme.colors.surfaceVariant,
                          borderColor: selected ? theme.colors.primary : 'transparent',
                        },
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setSelectedIcon(icon.name)}
                    >
                      <CategoryIcon name={icon.name} color={selected ? selectedColor : '#829087'} size={20} style={styles.pickerIcon} />
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            <View style={[styles.editorActions, { borderTopColor: theme.colors.border }]}>
              <AppButton label="Cancel" variant="ghost" onPress={() => setDialogVisible(false)} style={styles.editorButton} />
              <AppButton
                label={editingCategory ? 'Save changes' : 'Create category'}
                icon="check"
                onPress={handleSaveCategory}
                loading={createCategory.isPending || updateCategory.isPending}
                style={styles.editorButton}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { paddingBottom: 30 },
  tabs: { flexDirection: 'row', marginHorizontal: 20, padding: 5, borderRadius: 18, marginBottom: 23 },
  tab: { flex: 1, minHeight: 44, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 5, elevation: 1 },
  tabText: { fontSize: 13, fontWeight: '700' },
  tabCount: { minWidth: 21, height: 21, paddingHorizontal: 5, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tabCountText: { fontSize: 10, fontWeight: '800' },
  sectionHeader: { marginHorizontal: 20, marginBottom: 13, flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionCopy: { flex: 1 },
  sectionTitle: { fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.5 },
  sectionSubtitle: { fontSize: 11, lineHeight: 16, marginTop: 2 },
  categoryCard: { marginHorizontal: 20, marginBottom: 10, borderRadius: 21, borderWidth: 1, padding: 13, flexDirection: 'row', alignItems: 'center' },
  categoryCopy: { flex: 1, marginLeft: 12, marginRight: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  categoryName: { flexShrink: 1, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  defaultBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  defaultText: { fontSize: 9, lineHeight: 12, fontWeight: '700' },
  categoryType: { fontSize: 11, lineHeight: 15, marginTop: 3 },
  categoryActions: { flexDirection: 'row', gap: 6 },
  actionButton: { width: 37, height: 37, borderRadius: 13 },
  loadingState: { alignItems: 'center', padding: 60 },
  emptyCard: { marginHorizontal: 20, borderRadius: 23, borderWidth: 1, padding: 26, alignItems: 'center' },
  emptyIcon: { width: 62, height: 62, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  emptyTitle: { fontSize: 19, fontWeight: '800' },
  emptyText: { fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 6 },
  emptyButton: { marginTop: 18 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  editorSheet: { maxHeight: '92%', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 14 },
  editorHeader: { paddingHorizontal: 22 },
  editorScroll: { flexShrink: 1, width: '100%' },
  editorContent: { paddingHorizontal: 22, paddingBottom: 20 },
  previewCard: { borderRadius: 19, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  previewCopy: { flex: 1, marginLeft: 12 },
  previewName: { fontSize: 15, fontWeight: '700' },
  previewType: { fontSize: 11, marginTop: 3 },
  previewLabel: { fontSize: 8, fontWeight: '800', letterSpacing: 1.1 },
  pickerLabel: { fontSize: 14, lineHeight: 19, fontWeight: '700', marginBottom: 12 },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 25 },
  colorOption: { width: 44, height: 44, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  iconOption: { width: 50, height: 50, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pickerIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'transparent' },
  editorActions: { borderTopWidth: 1, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 26, flexDirection: 'row', gap: 8 },
  editorButton: { flex: 1 },
  pressed: { opacity: 0.6 },
});
