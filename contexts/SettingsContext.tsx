import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SettingsContextType {
  autoFillTransactionEnabled: boolean;
  toggleAutoFillTransaction: () => Promise<void>;
  trackIncomeEnabled: boolean;
  toggleTrackIncome: () => Promise<void>;
  isLoading: boolean;
}

const SettingsContext = createContext<SettingsContextType>({
  autoFillTransactionEnabled: true,
  toggleAutoFillTransaction: async () => {},
  trackIncomeEnabled: true,
  toggleTrackIncome: async () => {},
  isLoading: true,
});

const SETTINGS_KEYS = {
  AUTO_FILL_TRANSACTION: 'autoFillTransactionEnabled',
  TRACK_INCOME: 'trackIncomeEnabled',
};

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [autoFillTransactionEnabled, setAutoFillTransactionEnabled] = useState(true);
  const [trackIncomeEnabled, setTrackIncomeEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  // Load settings from AsyncStorage on mount
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const [autoFillSetting, trackIncomeSetting] = await Promise.all([
        AsyncStorage.getItem(SETTINGS_KEYS.AUTO_FILL_TRANSACTION),
        AsyncStorage.getItem(SETTINGS_KEYS.TRACK_INCOME),
      ]);

      if (autoFillSetting !== null) {
        setAutoFillTransactionEnabled(JSON.parse(autoFillSetting));
      }
      if (trackIncomeSetting !== null) {
        setTrackIncomeEnabled(JSON.parse(trackIncomeSetting));
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleAutoFillTransaction = async () => {
    try {
      const newValue = !autoFillTransactionEnabled;
      setAutoFillTransactionEnabled(newValue);
      await AsyncStorage.setItem(SETTINGS_KEYS.AUTO_FILL_TRANSACTION, JSON.stringify(newValue));
    } catch (error) {
      console.error('Error saving auto-fill transaction setting:', error);
      // Revert the state if saving failed
      setAutoFillTransactionEnabled(autoFillTransactionEnabled);
    }
  };

  const toggleTrackIncome = async () => {
    try {
      const newValue = !trackIncomeEnabled;
      setTrackIncomeEnabled(newValue);
      await AsyncStorage.setItem(SETTINGS_KEYS.TRACK_INCOME, JSON.stringify(newValue));
    } catch (error) {
      console.error('Error saving income tracking setting:', error);
      setTrackIncomeEnabled(trackIncomeEnabled);
    }
  };

  return (
    <SettingsContext.Provider
      value={{
        autoFillTransactionEnabled,
        toggleAutoFillTransaction,
        trackIncomeEnabled,
        toggleTrackIncome,
        isLoading,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
