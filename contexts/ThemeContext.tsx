import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  MD3DarkTheme as PaperDarkTheme,
  MD3LightTheme as PaperLightTheme,
  Provider as PaperProvider,
} from 'react-native-paper';

/**
 * Frugify's visual language lives here. Keeping semantic colors in the theme
 * lets every screen stay consistent in both light and dark mode.
 */
export const lightTheme = {
  ...PaperLightTheme,
  dark: false,
  colors: {
    ...PaperLightTheme.colors,
    primary: '#175C46',
    onPrimary: '#FFFFFF',
    primaryContainer: '#DDEEE6',
    onPrimaryContainer: '#123F32',
    secondary: '#6558C8',
    onSecondary: '#FFFFFF',
    accent: '#BFE8A7',
    background: '#F4F6F3',
    surface: '#FFFFFF',
    surfaceVariant: '#EDF1ED',
    elevated: '#FFFFFF',
    text: '#17201B',
    textSecondary: '#66716A',
    placeholder: '#8A948E',
    outline: '#DDE4DE',
    border: '#E4E9E5',
    success: '#187B57',
    successSoft: '#E4F4EB',
    danger: '#D95C62',
    dangerSoft: '#FCECEE',
    warning: '#C78522',
    warningSoft: '#FFF3DD',
    hero: '#173F33',
    heroText: '#FFFFFF',
    heroMuted: '#B8CDC3',
    heroAccent: '#C4ECAE',
    backdrop: 'rgba(10, 24, 18, 0.48)',
  },
};

export const darkTheme = {
  ...PaperDarkTheme,
  dark: true,
  colors: {
    ...PaperDarkTheme.colors,
    primary: '#A8DDBD',
    onPrimary: '#102E24',
    primaryContainer: '#284C3E',
    onPrimaryContainer: '#D9F2E3',
    secondary: '#B9AEFF',
    onSecondary: '#21174C',
    accent: '#BFE8A7',
    background: '#0E1310',
    surface: '#161D19',
    surfaceVariant: '#202923',
    elevated: '#1C2520',
    text: '#EDF3EF',
    textSecondary: '#A4B0A8',
    placeholder: '#7F8D84',
    outline: '#354139',
    border: '#29342D',
    success: '#8BD5AF',
    successSoft: '#1D372B',
    danger: '#F0A0A5',
    dangerSoft: '#3B2427',
    warning: '#E7BA70',
    warningSoft: '#382F20',
    hero: '#1C4638',
    heroText: '#FFFFFF',
    heroMuted: '#B8CDC3',
    heroAccent: '#C4ECAE',
    backdrop: 'rgba(0, 0, 0, 0.68)'
  },
};

export type AppTheme = typeof lightTheme;

interface ThemeContextData {
  isDarkMode: boolean;
  theme: AppTheme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextData>({} as ThemeContextData);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const loadThemePreference = async () => {
      try {
        const storedPreference = await AsyncStorage.getItem('themePreference');
        if (storedPreference !== null) {
          setIsDarkMode(JSON.parse(storedPreference));
        }
      } catch (error) {
        console.error('Failed to load theme preference from storage', error);
      }
    };

    loadThemePreference();
  }, []);

  const toggleTheme = async () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    try {
      await AsyncStorage.setItem('themePreference', JSON.stringify(newMode));
    } catch (error) {
      console.error('Failed to save theme preference to storage', error);
    }
  };

  const theme = (isDarkMode ? darkTheme : lightTheme) as AppTheme;

  return (
    <ThemeContext.Provider value={{ isDarkMode, theme, toggleTheme }}>
      <PaperProvider theme={theme}>{children}</PaperProvider>
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
