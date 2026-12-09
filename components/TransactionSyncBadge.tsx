import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

export default function TransactionSyncBadge({
  syncStatus,
  size = 15,
}: {
  syncStatus: 'pending' | 'synced' | 'error';
  size?: number;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.badge}>
      {syncStatus === 'pending' ? (
        <ActivityIndicator size="small" color={theme.colors.primary} />
      ) : (
        <MaterialCommunityIcons
          name={syncStatus === 'synced' ? 'check-circle-outline' : 'alert-circle-outline'}
          size={size}
          color={syncStatus === 'synced' ? theme.colors.success : theme.colors.danger}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 22,
    alignItems: 'center',
    marginLeft: 5,
  },
});
