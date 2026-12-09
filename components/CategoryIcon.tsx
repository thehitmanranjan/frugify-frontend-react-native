import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface CategoryIconProps {
  name: string;
  color: string;
  size?: number;
  style?: any;
  solid?: boolean;
}

const iconMap: { [key: string]: string } = {
  activity: 'heart-pulse',
  banknote: 'cash',
  book: 'book-open-variant',
  briefcase: 'briefcase',
  'credit-card': 'credit-card-outline',
  film: 'movie-open-outline',
  gift: 'gift-outline',
  home: 'home-variant-outline',
  map: 'map-marker-outline',
  'plus-circle': 'plus-circle-outline',
  'shopping-bag': 'shopping-outline',
  'trending-up': 'trending-up',
  utensils: 'silverware-fork-knife',
  shower: 'shower',
  car: 'car-outline',
  'tshirt-crew': 'tshirt-crew-outline',
  cellphone: 'cellphone',
  'hand-heart': 'hand-heart-outline',
  'silverware-fork-knife': 'silverware-fork-knife',
  food: 'food-outline',
  'account-group': 'account-group-outline',
  'gas-station': 'gas-station-outline',
  laptop: 'laptop',
  'heart-pulse': 'heart-pulse',
  hotel: 'bed-outline',
  airplane: 'airplane',
  sofa: 'sofa-outline',
  'dots-horizontal': 'dots-horizontal',
  parking: 'parking',
  'flower-tulip': 'flower-tulip',
  monitor: 'monitor',
  school: 'school-outline',
  flash: 'flash-outline',
  delete: 'delete-outline',
};

function readableColor(hex: string) {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return hex;
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  if (luminance < 0.72) return hex;
  const darken = (channel: number) => Math.round(channel * 0.48).toString(16).padStart(2, '0');
  return `#${darken(red)}${darken(green)}${darken(blue)}`;
}

export default function CategoryIcon({ name, color, size = 20, style, solid = false }: CategoryIconProps) {
  const iconName = (iconMap[name] || name || 'help-circle-outline') as React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  const iconColor = solid ? '#FFFFFF' : readableColor(color);
  const backgroundColor = solid ? color : /^#[0-9A-Fa-f]{6}$/.test(color) ? `${color}1C` : '#E9EFEA';

  return (
    <View style={[styles.container, { backgroundColor }, style]}>
      <MaterialCommunityIcons name={iconName} size={size} color={iconColor} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 44,
    height: 44,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
