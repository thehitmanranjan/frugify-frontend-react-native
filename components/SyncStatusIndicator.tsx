import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSyncStatus } from '../hooks/useLocalTransactions';
import { useTheme } from '../contexts/ThemeContext';

export default function SyncStatusIndicator({ onPress }: { onPress?: () => void }) {
  const { theme } = useTheme();
  const syncStatus = useSyncStatus();
  if (syncStatus.pending === 0 && syncStatus.errors === 0) return null;

  const hasError = syncStatus.errors > 0;
  const color = hasError ? theme.colors.danger : theme.colors.primary;
  const content = (
    <>
      {syncStatus.pending > 0 ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <MaterialCommunityIcons name="alert-circle-outline" size={16} color={color} />
      )}
      <Text style={[styles.text, { color }]}>
        {syncStatus.pending > 0 ? `Syncing ${syncStatus.pending}` : `${syncStatus.errors} not synced`}
      </Text>
    </>
  );

  const containerStyle = [styles.container, { backgroundColor: hasError ? theme.colors.dangerSoft : theme.colors.primaryContainer }];
  if (!onPress) return <View style={containerStyle}>{content}</View>;
  return <TouchableOpacity style={containerStyle} onPress={onPress} activeOpacity={0.65}>{content}</TouchableOpacity>;
}

const styles = StyleSheet.create({
  container: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  text: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
});
