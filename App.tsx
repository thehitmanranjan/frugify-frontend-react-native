import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import HomeScreen from './screens/HomeScreen';
import BudgetScreen from './screens/BudgetScreen';
import SettingsScreen from './screens/SettingsScreen';
import CategoriesScreen from './screens/CategoriesScreen';
import SignupScreen from './screens/SignupScreen';
import EmailOtpScreen from './screens/EmailOtpScreen';
import LoginScreen from './screens/LoginScreen';

import { DateProvider } from './contexts/DateContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { SyncProvider } from './contexts/SyncContext';
import { SearchProvider } from './contexts/SearchContext';
import { SyncManager } from './contexts/SyncManager';
import { ToastProvider } from './contexts/ToastContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { DatabaseInitializer } from './components/DatabaseInitializer';
import { BrandMark } from './components/ui';

import { queryClient } from './lib/apiClient';
import { navigationRef } from './lib/RootNavigation';

export type RootStackParamList = {
  Home: undefined;
  Budget: undefined;
  Settings: undefined;
  Categories: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

const AppNavigator = () => (
  <Stack.Navigator
    initialRouteName="Home"
    screenOptions={{
      headerShown: false,
      cardStyle: { backgroundColor: 'transparent' },
    }}
  >
    <Stack.Screen name="Home" component={HomeScreen} />
    <Stack.Screen name="Budget" component={BudgetScreen} />
    <Stack.Screen name="Settings" component={SettingsScreen} />
    <Stack.Screen name="Categories" component={CategoriesScreen} />
  </Stack.Navigator>
);

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.crashContainer}>
          <View style={styles.crashMark}><Text style={styles.crashMarkText}>F</Text></View>
          <Text style={styles.crashTitle}>Let’s try that again</Text>
          <Text style={styles.crashMessage}>
            Frugify ran into an unexpected issue. Restart the app to get back to your finances.
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const MainScreen = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { theme } = useTheme();
  const [showSignup, setShowSignup] = React.useState(false);
  const [showEmailOtp, setShowEmailOtp] = React.useState(false);
  const [verifiedEmail, setVerifiedEmail] = React.useState('');
  const [emailToken, setEmailToken] = React.useState('');

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.colors.background }]}>
        <BrandMark size={60} />
        <Text style={[styles.loadingBrand, { color: theme.colors.text }]}>frugify</Text>
        <ActivityIndicator color={theme.colors.primary} style={styles.loader} />
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      documentTitle={{ formatter: () => 'Frugify' }}
      theme={{
        dark: theme.dark,
        colors: {
          background: theme.colors.background,
          primary: theme.colors.primary,
          card: theme.colors.surface,
          text: theme.colors.text,
          border: theme.colors.border,
          notification: theme.colors.secondary,
        },
      }}
    >
      {isAuthenticated ? (
        <AppNavigator />
      ) : showSignup ? (
        <SignupScreen
          onSignupSuccess={() => {
            setShowSignup(false);
            setVerifiedEmail('');
            setEmailToken('');
          }}
          onBackToLogin={() => setShowSignup(false)}
          verifiedEmail={verifiedEmail}
          emailToken={emailToken}
        />
      ) : showEmailOtp ? (
        <EmailOtpScreen
          onOtpVerified={(email, token) => {
            setVerifiedEmail(email);
            setEmailToken(token);
            setShowEmailOtp(false);
            setShowSignup(true);
          }}
          onBackToLogin={() => setShowEmailOtp(false)}
        />
      ) : (
        <LoginScreen onCreateAccount={() => setShowEmailOtp(true)} />
      )}
      <StatusBar style={!isAuthenticated || theme.dark ? 'light' : 'dark'} />
    </NavigationContainer>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <DatabaseInitializer>
              <SettingsProvider>
                <ThemeProvider>
                  <DateProvider>
                    <SearchProvider>
                      <SyncProvider>
                        <ToastProvider>
                          <SyncManager />
                          <MainScreen />
                        </ToastProvider>
                      </SyncProvider>
                    </SearchProvider>
                  </DateProvider>
                </ThemeProvider>
              </SettingsProvider>
            </DatabaseInitializer>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingBrand: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1,
    marginTop: 14,
  },
  loader: {
    marginTop: 28,
  },
  crashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#F4F6F3',
  },
  crashMark: {
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: '#175C46',
    alignItems: 'center',
    justifyContent: 'center',
  },
  crashMarkText: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  crashTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: '#17201B',
    letterSpacing: -0.7,
    marginTop: 24,
  },
  crashMessage: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    color: '#66716A',
    marginTop: 10,
    maxWidth: 330,
  },
});
