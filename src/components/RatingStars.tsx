import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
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
          const isFull = starIdx <= rating;
          return (
            <TouchableOpacity
              key={i}
              onPress={() => onRate?.(starIdx)}
              disabled={!onRate}
              activeOpacity={0.7}
            >
              <Feather
                name="star"
                size={size}
                color={isFull ? C.gold : theme.border}
                fill={isFull ? C.gold : 'transparent'}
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
