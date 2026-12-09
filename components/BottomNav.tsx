import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type NavigationProp = StackNavigationProp<{
  Home: undefined;
  Budget: undefined;
  Settings: undefined;
}>;

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const destinations: {
  route: 'Home' | 'Budget' | 'Settings';
  label: string;
  icon: IconName;
  activeIcon: IconName;
}[] = [
  { route: 'Home', label: 'Overview', icon: 'view-dashboard-outline', activeIcon: 'view-dashboard' },
  { route: 'Budget', label: 'Budget', icon: 'chart-donut', activeIcon: 'chart-donut' },
  { route: 'Settings', label: 'Settings', icon: 'tune-variant', activeIcon: 'tune-variant' },
];

export default function BottomNav() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute();
  const { theme } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.elevated,
          borderColor: theme.colors.border,
          shadowColor: theme.dark ? '#000000' : '#294337',
        },
      ]}
    >
      {destinations.map((destination) => {
        const active = route.name === destination.route;
        return (
          <Pressable
            key={destination.route}
            accessibilityRole="tab"
            accessibilityLabel={destination.label}
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) navigation.navigate(destination.route);
            }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <View
              style={[
                styles.iconWrap,
                active && { backgroundColor: theme.colors.primaryContainer },
              ]}
            >
              <MaterialCommunityIcons
                name={active ? destination.activeIcon : destination.icon}
                size={21}
                color={active ? theme.colors.primary : theme.colors.placeholder}
              />
            </View>
            <Text
              style={[
                styles.label,
                { color: active ? theme.colors.primary : theme.colors.placeholder },
                active && styles.activeLabel,
              ]}
            >
              {destination.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 25,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 7,
    zIndex: 20,
  },
  item: {
    flex: 1,
    minHeight: 53,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconWrap: {
    width: 48,
    height: 29,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500',
  },
  activeLabel: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.6,
  },
});
