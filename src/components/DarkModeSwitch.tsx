import { useTheme } from '@/src/context/ThemeContext';
import { C } from '@/src/theme';
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { TouchableOpacity, View } from 'react-native';

export default function DarkModeSwitch({ position = 'absolute' }: { position?: 'absolute' | 'relative' }) {
  const { isDark, toggle, theme } = useTheme();

  const TRACK_W = 58;
  const TRACK_H = 30;
  const THUMB_SIZE = 24;
  const THUMB_TRAVEL = TRACK_W - THUMB_SIZE - 4;

  const positionStyle = position === 'absolute'
    ? { position: 'absolute' as const, top: 48, right: 24, zIndex: 20 }
    : {};

  return (
    <View style={positionStyle}>
      <TouchableOpacity onPress={toggle} activeOpacity={0.9}>
        <View style={{
          width: TRACK_W,
          height: TRACK_H,
          borderRadius: TRACK_H / 2,
          backgroundColor: isDark ? theme.brand : theme.brandSoft,
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: isDark ? theme.outline : theme.border,
        }}>
          <View style={{
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            borderRadius: THUMB_SIZE / 2,
            backgroundColor: theme.card,
            transform: [{ translateX: isDark ? THUMB_TRAVEL : 2 }],
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: C.black,
            shadowOpacity: 0.2,
            shadowRadius: 4,
            shadowOffset: { width: 0, height: 2 },
            elevation: 3,
          }}>
            <Feather
              name={isDark ? 'moon' : 'sun'}
              size={13}
              color={theme.gold}
            />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
}