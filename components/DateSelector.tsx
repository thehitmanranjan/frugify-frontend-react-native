import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Calendar } from 'react-native-calendars';
import { format } from 'date-fns';
import { useDate } from '../contexts/DateContext';
import { useTheme } from '../contexts/ThemeContext';
import { AppButton, SheetHeader } from './ui';

export default function DateSelector() {
  const { theme } = useTheme();
  const [calendarVisible, setCalendarVisible] = useState(false);
  const {
    currentDate,
    formattedPeriod,
    goToPreviousPeriod,
    goToNextPeriod,
    resetToToday,
    setCurrentDate,
  } = useDate();

  return (
    <>
      <View style={[styles.container, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Pressable
          onPress={goToPreviousPeriod}
          accessibilityRole="button"
          accessibilityLabel="Previous period"
          hitSlop={6}
          style={({ pressed }) => [styles.arrowButton, { backgroundColor: theme.colors.surfaceVariant }, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="chevron-left" size={23} color={theme.colors.text} />
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.periodButton, pressed && styles.pressed]}
          onPress={() => setCalendarVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={`Choose date. Current period ${formattedPeriod}`}
        >
          <MaterialCommunityIcons name="calendar-blank-outline" size={18} color={theme.colors.primary} />
          <Text style={[styles.periodText, { color: theme.colors.text }]} numberOfLines={1}>{formattedPeriod}</Text>
          <MaterialCommunityIcons name="chevron-down" size={16} color={theme.colors.placeholder} />
        </Pressable>

        <Pressable
          onPress={goToNextPeriod}
          accessibilityRole="button"
          accessibilityLabel="Next period"
          hitSlop={6}
          style={({ pressed }) => [styles.arrowButton, { backgroundColor: theme.colors.surfaceVariant }, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="chevron-right" size={23} color={theme.colors.text} />
        </Pressable>
      </View>

      <Modal
        visible={calendarVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCalendarVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.colors.backdrop }]}>
          <View style={[styles.calendarSheet, { backgroundColor: theme.colors.surface }]}>
            <SheetHeader title="Choose a date" subtitle="Jump to any day in your financial history." onClose={() => setCalendarVisible(false)} />
            <Calendar
              current={format(currentDate, 'yyyy-MM-dd')}
              onDayPress={(date: { dateString: string }) => {
                setCurrentDate(new Date(date.dateString));
                setCalendarVisible(false);
              }}
              markedDates={{
                [format(currentDate, 'yyyy-MM-dd')]: {
                  selected: true,
                  selectedColor: theme.colors.primary,
                },
              }}
              theme={{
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
            <AppButton
              label="Back to today"
              icon="calendar-today"
              variant="secondary"
              onPress={() => {
                resetToToday();
                setCalendarVisible(false);
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 18,
    borderWidth: 1,
    padding: 6,
  },
  arrowButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 5,
  },
  periodText: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  calendarSheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 32,
  },
  calendar: {
    marginHorizontal: -8,
    marginBottom: 18,
  },
  pressed: {
    opacity: 0.6,
  },
});
