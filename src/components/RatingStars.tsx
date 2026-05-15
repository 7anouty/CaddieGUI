import { FontAwesome } from '@expo/vector-icons';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Theme } from '../context/ThemeContext';
import { C } from '../theme';

interface RatingStarsProps {
  rating: number;
  maxRating?: number;
  size?: number;
  onRate?: (rating: number) => void;
  label?: string;
  theme: Theme;
}

export const RatingStars = ({
  rating,
  maxRating = 5,
  size = 24,
  onRate,
  label,
  theme,
}: RatingStarsProps) => {
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {Array.from({ length: maxRating }).map((_, i) => {
          const starIdx = i + 1;
          const isFull = starIdx <= Math.round(rating);
          return (
            <TouchableOpacity
              key={i}
              onPress={() => onRate?.(starIdx)}
              disabled={!onRate}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            >
              {/* FontAwesome "star" = filled, "star-o" = outline */}
              <FontAwesome
                name={isFull ? 'star' : 'star-o'}
                size={size}
                color={isFull ? C.gold : theme.border}
              />
            </TouchableOpacity>
          );
        })}
      </View>
      {label && (
        <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '700' }}>
          {label}
        </Text>
      )}
    </View>
  );
};