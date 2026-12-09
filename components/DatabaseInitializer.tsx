import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { database } from '../lib/database';
import { syncManager } from '../lib/syncManager';
import { useAuth } from '../contexts/AuthContext';

export function DatabaseInitializer({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const initDatabase = async () => {
      try {
        await database.init();
        console.log('Database initialized successfully');
      } catch (error) {
        console.error('Failed to initialize database:', error);
      } finally {
        setIsReady(true);
      }
    };
    initDatabase();
  }, []);

  useEffect(() => {
    if (isAuthenticated && isReady) {
      syncManager.startBackgroundSync(30000);
      return () => syncManager.stopBackgroundSync();
    }
  }, [isAuthenticated, isReady]);

  if (!isReady) {
    return (
      <View style={styles.container}>
        <View style={styles.mark}><MaterialCommunityIcons name="leaf" size={34} color="#173F33" /></View>
        <Text style={styles.brand}>frugify</Text>
        <Text style={styles.tagline}>Money, in focus.</Text>
        <ActivityIndicator color="#C4ECAE" style={styles.loader} />
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#173F33', alignItems: 'center', justifyContent: 'center' },
  mark: { width: 64, height: 64, borderRadius: 21, backgroundColor: '#C4ECAE', alignItems: 'center', justifyContent: 'center' },
  brand: { color: '#FFFFFF', fontSize: 32, fontWeight: '800', letterSpacing: -1, marginTop: 16 },
  tagline: { color: '#B8CDC3', fontSize: 13, marginTop: 4 },
  loader: { marginTop: 30 },
});
