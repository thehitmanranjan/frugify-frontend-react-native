import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import InsightsSheet from './InsightsSheet';
import AISparkleIcon from './AISparkleIcon';
import { BrandMark, IconButton } from './ui';
import { useTheme } from '../contexts/ThemeContext';
import { useSync } from '../contexts/SyncContext';
import { useDate } from '../contexts/DateContext';
import { useSearch } from '../contexts/SearchContext';
import { apiRequest } from '../lib/apiClient';
import { formatTransactionAmount } from '../lib/formatters';
import { formatTransactionDate } from '../lib/date-utils';

interface HeaderProps {
  showBackButton?: boolean;
  title?: string;
  subtitle?: string;
  onBackPress?: () => void;
}

interface SearchResult {
  id: number;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string;
  category_id: number;
}

interface ApiSearchResponse {
  results: {
    id: string;
    content: {
      id: number;
      amount: number;
      description: string;
      date: string;
      categoryId: number;
      categoryName: string;
      userId: number;
    };
    metadata: { summary: string; searchableText: string };
    score: number;
  }[];
  total: number;
  count: number;
  query: string;
}

type NavigationProp = StackNavigationProp<{
  Home: undefined;
  Budget: undefined;
  Settings: undefined;
  Categories: undefined;
}>;

export default function Header({ showBackButton = false, title, subtitle, onBackPress }: HeaderProps = {}) {
  const navigation = useNavigation<NavigationProp>();
  const { theme } = useTheme();
  const { syncing, triggerSync } = useSync();
  const { setCurrentDate, setTimeRange } = useDate();
  const { setSearchTarget } = useSearch();
  const rotateAnim = useRef(new Animated.Value(0)).current;

  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [totalResults, setTotalResults] = useState(0);
  const [showingLimitedResults, setShowingLimitedResults] = useState(false);
  const [insightsVisible, setInsightsVisible] = useState(false);
  const searchInputRef = useRef<TextInput>(null);
  const MAX_DISPLAYED_RESULTS = 50;

  useEffect(() => {
    if (syncing) {
      Animated.loop(
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();
    } else {
      rotateAnim.stopAnimation();
      rotateAnim.setValue(0);
    }
  }, [syncing, rotateAnim]);

  const spin = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  useEffect(() => {
    const timeoutId = setTimeout(async () => {
      if (!searchVisible) return;
      const query = searchQuery.trim();
      if (!query) {
        setSearchResults([]);
        setTotalResults(0);
        setSearchError('');
        return;
      }

      setSearchLoading(true);
      setSearchError('');
      try {
        const response = await apiRequest<ApiSearchResponse>(
          'GET',
          `/api/search/transactions?query=${encodeURIComponent(query)}&limit=${MAX_DISPLAYED_RESULTS}`
        );
        const incomeKeywords = ['salary', 'income', 'bonus', 'interest', 'dividend', 'refund', 'cashback'];
        const transformedResults: SearchResult[] = response.results
          .slice(0, MAX_DISPLAYED_RESULTS)
          .map((result) => ({
            id: result.content.id,
            description: result.content.description,
            amount: result.content.amount,
            type: incomeKeywords.some((keyword) =>
              (result.content.categoryName || '').toLowerCase().includes(keyword)
            )
              ? 'income'
              : 'expense',
            category: result.content.categoryName,
            date: result.content.date,
            category_id: result.content.categoryId,
          }));
        setSearchResults(transformedResults);
        setTotalResults(response.total);
        setShowingLimitedResults(response.total > MAX_DISPLAYED_RESULTS);
      } catch (error) {
        console.error('Search error:', error);
        setSearchResults([]);
        setTotalResults(0);
        setSearchError('Search is unavailable right now. Check your connection and try again.');
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, searchVisible]);

  const closeSearch = () => {
    setSearchVisible(false);
    setSearchQuery('');
    setSearchResults([]);
    setTotalResults(0);
    setSearchError('');
    setShowingLimitedResults(false);
  };

  const handleSearchResultPress = (result: SearchResult) => {
    setCurrentDate(new Date(result.date));
    setTimeRange('day');
    setSearchTarget({ categoryId: result.category_id, transactionId: result.id });
    closeSearch();
    navigation.navigate('Home');
  };

  const renderSearchResult = ({ item }: { item: SearchResult }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open transaction ${item.description}`}
      style={({ pressed }) => [
        styles.resultItem,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        pressed && styles.pressed,
      ]}
      onPress={() => handleSearchResultPress(item)}
    >
      <View style={[styles.resultIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
        <MaterialCommunityIcons name="receipt" size={21} color={theme.colors.primary} />
      </View>
      <View style={styles.resultCopy}>
        <Text style={[styles.resultDescription, { color: theme.colors.text }]} numberOfLines={1}>
          {item.description || item.category}
        </Text>
        <Text style={[styles.resultMeta, { color: theme.colors.textSecondary }]} numberOfLines={1}>
          {item.category} · {formatTransactionDate(item.date)}
        </Text>
      </View>
      <View style={styles.resultAmountWrap}>
        <Text style={[styles.resultAmount, { color: theme.colors.text }]}>
          {formatTransactionAmount(item.amount, item.type)}
        </Text>
        <MaterialCommunityIcons name="arrow-top-right" size={16} color={theme.colors.placeholder} />
      </View>
    </Pressable>
  );

  return (
    <>
      <View style={[styles.header, title ? styles.detailHeader : undefined]}>
        {title ? (
          <View style={styles.titleRow}>
            {showBackButton && (
              <IconButton
                icon="arrow-left"
                accessibilityLabel="Go back"
                onPress={onBackPress || (() => navigation.goBack())}
                style={styles.backButton}
              />
            )}
            <View style={styles.titleCopy}>
              <Text style={[styles.screenEyebrow, { color: theme.colors.primary }]}>FRUGIFY</Text>
              <Text style={[styles.screenTitle, { color: theme.colors.text }]}>{title}</Text>
              {subtitle && <Text style={[styles.screenSubtitle, { color: theme.colors.textSecondary }]}>{subtitle}</Text>}
            </View>
          </View>
        ) : (
          <>
            <View style={styles.brandContainer}>
              <BrandMark size={39} />
              <View>
                <Text style={[styles.brandName, { color: theme.colors.text }]}>frugify</Text>
                <Text style={[styles.brandTagline, { color: theme.colors.textSecondary }]}>Money, in focus.</Text>
              </View>
            </View>
            <View style={styles.actions}>
              <IconButton icon="magnify" accessibilityLabel="Search transactions" onPress={() => setSearchVisible(true)} />
              <IconButton
                icon="refresh"
                accessibilityLabel="Sync transactions"
                onPress={triggerSync}
              >
                <Animated.View style={{ transform: [{ rotate: spin }] }}>
                  <MaterialCommunityIcons name="refresh" size={20} color={theme.colors.text} />
                </Animated.View>
              </IconButton>
              <IconButton
                icon="creation"
                accessibilityLabel="Open AI insights"
                onPress={() => setInsightsVisible(true)}
                backgroundColor={theme.colors.primaryContainer}
              >
                <AISparkleIcon size={22} color={theme.colors.primary} />
              </IconButton>
            </View>
          </>
        )}
      </View>

      <Modal visible={searchVisible} animationType="slide" onRequestClose={closeSearch}>
        <SafeAreaView style={[styles.searchScreen, { backgroundColor: theme.colors.background }]}>
          <View style={styles.searchHeader}>
            <View style={[styles.searchInputShell, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <MaterialCommunityIcons name="magnify" size={21} color={theme.colors.placeholder} />
              <TextInput
                ref={searchInputRef}
                style={[styles.searchInput, { color: theme.colors.text }]}
                placeholder="Search your activity"
                placeholderTextColor={theme.colors.placeholder}
                selectionColor={theme.colors.primary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
                returnKeyType="search"
              />
              {!!searchQuery && (
                <Pressable onPress={() => setSearchQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                  <MaterialCommunityIcons name="close-circle" size={19} color={theme.colors.placeholder} />
                </Pressable>
              )}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close search" onPress={closeSearch} hitSlop={8} style={({ pressed }) => pressed && styles.pressed}>
              <Text style={[styles.cancelText, { color: theme.colors.primary }]}>Cancel</Text>
            </Pressable>
          </View>

          <View style={styles.searchBody}>
            <View style={styles.searchTitleRow}>
              <Text style={[styles.searchTitle, { color: theme.colors.text }]}>
                {searchQuery ? 'Search results' : 'Find a transaction'}
              </Text>
              {totalResults > 0 && (
                <Text style={[styles.searchCount, { color: theme.colors.textSecondary }]}>
                  {showingLimitedResults ? `${searchResults.length} of ${totalResults}` : `${totalResults} found`}
                </Text>
              )}
            </View>

            {searchLoading ? (
              <View style={styles.searchState}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={[styles.stateText, { color: theme.colors.textSecondary }]}>Looking through your activity…</Text>
              </View>
            ) : searchError ? (
              <View style={styles.searchState}>
                <MaterialCommunityIcons name="cloud-alert" size={42} color={theme.colors.danger} />
                <Text style={[styles.stateTitle, { color: theme.colors.text }]}>Couldn’t search</Text>
                <Text style={[styles.stateText, { color: theme.colors.textSecondary }]}>{searchError}</Text>
              </View>
            ) : searchResults.length > 0 ? (
              <FlatList
                data={searchResults}
                renderItem={renderSearchResult}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.resultsList}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                ListFooterComponent={
                  showingLimitedResults ? (
                    <Text style={[styles.resultsHint, { color: theme.colors.placeholder }]}>
                      Refine your search to narrow down the remaining results.
                    </Text>
                  ) : null
                }
              />
            ) : searchQuery ? (
              <View style={styles.searchState}>
                <MaterialCommunityIcons name="text-search" size={44} color={theme.colors.placeholder} />
                <Text style={[styles.stateTitle, { color: theme.colors.text }]}>No matches yet</Text>
                <Text style={[styles.stateText, { color: theme.colors.textSecondary }]}>
                  Try a merchant, category, note, or a different keyword.
                </Text>
              </View>
            ) : (
              <View style={styles.searchState}>
                <View style={[styles.searchHeroIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                  <MaterialCommunityIcons name="magnify" size={34} color={theme.colors.primary} />
                </View>
                <Text style={[styles.stateTitle, { color: theme.colors.text }]}>What are you looking for?</Text>
                <Text style={[styles.stateText, { color: theme.colors.textSecondary }]}>
                  Search by merchant, note, category, or amount. Select a result to jump straight to it.
                </Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      </Modal>

      <InsightsSheet isVisible={insightsVisible} onClose={() => setInsightsVisible(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 76,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  detailHeader: {
    minHeight: 102,
    justifyContent: 'flex-start',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandName: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  brandTagline: {
    fontSize: 10,
    lineHeight: 14,
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    marginRight: 14,
  },
  titleCopy: {
    flex: 1,
  },
  screenEyebrow: {
    fontSize: 9,
    lineHeight: 12,
    fontWeight: '800',
    letterSpacing: 1.7,
    marginBottom: 2,
  },
  screenTitle: {
    fontSize: 29,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.9,
  },
  screenSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  searchScreen: {
    flex: 1,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  searchInputShell: {
    flex: 1,
    height: 52,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    gap: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  searchBody: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  searchTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  searchTitle: {
    fontSize: 23,
    lineHeight: 29,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  searchCount: {
    fontSize: 12,
  },
  resultsList: {
    paddingBottom: 30,
  },
  resultItem: {
    borderRadius: 19,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  resultIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  resultCopy: {
    flex: 1,
    marginRight: 10,
  },
  resultDescription: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  resultMeta: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  resultAmountWrap: {
    alignItems: 'flex-end',
    gap: 3,
  },
  resultAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  searchState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 35,
    paddingBottom: 90,
  },
  searchHeroIcon: {
    width: 74,
    height: 74,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  stateTitle: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 16,
  },
  stateText: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 9,
  },
  resultsHint: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    padding: 18,
  },
  pressed: {
    opacity: 0.65,
  },
});
