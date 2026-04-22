import { C } from '@/src/theme';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef } from 'react';
import { Animated, Text, TouchableOpacity } from 'react-native';

export default function PremiumButton({ onPress, loading, theme, title }: any) {
    const scaleAnim = useRef(new Animated.Value(1)).current;

    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.9}
            disabled={loading}
            onPressIn={() => Animated.spring(scaleAnim, { toValue: 0.96, useNativeDriver: true }).start()}
            onPressOut={() => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start()}
        >
            <Animated.View style={{
                transform: [{ scale: scaleAnim }],
                overflow: 'hidden',
                borderRadius: 20,
                marginBottom: 16,
                elevation: 8,
                shadowColor: theme.brand,
                shadowOpacity: 0.4,
                shadowRadius: 15,
                shadowOffset: { width: 0, height: 6 },
            }}>
                <LinearGradient
                    colors={[theme.brand, '#2A5D4D']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                        paddingVertical: 20,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Text style={{ color: C.white, textAlign: 'center', fontWeight: '900', fontSize: 17, letterSpacing: 1.5 }}>
                        {loading ? 'CHARGEMENT...' : title}
                    </Text>
                </LinearGradient>
            </Animated.View>
        </TouchableOpacity>
    );
};