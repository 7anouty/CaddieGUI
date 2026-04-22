import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line as SvgLine } from 'react-native-svg';
import { TextureOverlay } from './TextureOverlay';

interface HeroCardProps {
  points?: number;
}

export default function HeroCard({ points = 0 }: HeroCardProps) {
  const { user } = useAuth();
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const MAX_PTS = 5000;
  const progress = Math.min(points / MAX_PTS, 1);
  const SIZE = 120;
  const STROKE = 10;
  const CENTER = SIZE / 2;
  const RADIUS = (SIZE - STROKE) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  const R_IN = RADIUS - 6;
  const R_OUT = RADIUS + 6;
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  const getLinePoints = (pts: number) => {
    const angle = (pts / MAX_PTS) * 360 - 90;
    const rad = (angle * Math.PI) / 180;
    return {
      x1: CENTER + R_IN * Math.cos(rad),
      y1: CENTER + R_IN * Math.sin(rad),
      x2: CENTER + R_OUT * Math.cos(rad),
      y2: CENTER + R_OUT * Math.sin(rad),
    };
  };

  const l2000 = getLinePoints(2000);
  const l4000 = getLinePoints(4000);
  const l5000 = getLinePoints(5000);

  const getColor = (threshold: number, reachedColor: string, unreachedColor: string) =>
    points >= threshold ? reachedColor : unreachedColor;

  return (
    <TextureOverlay
      style={{
        marginHorizontal: 16,
        marginTop: 12,
        borderRadius: 28,
        marginBottom: 20,
        backgroundColor: theme.card,
        borderWidth: 1,
        borderColor: theme.border,
        shadowColor: theme.brand,
        shadowOpacity: isDark ? 0.2 : 0.04,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 8 },
        elevation: 4,
      }}
    >
      <LinearGradient
        colors={theme.cardGradient}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ padding: 24 }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1, marginRight: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.brand }} />
              <Text style={{ color: theme.brand, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 }}>
                POINTS DE FIDÉLITÉ
              </Text>
            </View>

            <Text style={{ color: theme.ink, fontSize: 24, fontWeight: '900', marginBottom: 16 }}>
              Bonjour, {user?.username ?? 'Client'}
            </Text>

            <View style={{ flexDirection: 'column', flexWrap: 'wrap', gap: 10 }}>
              <TouchableOpacity
                onPress={() => router.push('/coupons' as any)}
                activeOpacity={0.8}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 8,
                  backgroundColor: theme.brandSoft, borderRadius: 16,
                  borderWidth: 1, borderColor: theme.border,
                  paddingHorizontal: 16, paddingVertical: 10,
                }}
              >
                <Feather name="gift" size={14} color={theme.accent} />
                <Text style={{ color: theme.ink, fontSize: 13, fontWeight: '800' }}>Cadeaux</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.push({ pathname: '/(tabs)/profil', params: { tab: 'points' } } as any)}
                activeOpacity={0.8}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 8,
                  backgroundColor: theme.brandSoft, borderRadius: 16,
                  borderWidth: 1, borderColor: theme.border,
                  paddingHorizontal: 16, paddingVertical: 10,
                }}
              >
                <Feather name="user" size={14} color={theme.brand} />
                <Text style={{ color: theme.ink, fontSize: 13, fontWeight: '800' }}>Compte</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ width: SIZE, height: SIZE, justifyContent: 'center', alignItems: 'center' }}>
            <Svg width={SIZE} height={SIZE}>
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                stroke={theme.border}
                strokeWidth={STROKE}
                fill="none"
              />
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                stroke={theme.brand}
                strokeWidth={STROKE}
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="none"
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
              />
              <SvgLine {...l2000} stroke={getColor(2000, theme.accent, theme.border)} strokeWidth={3} strokeLinecap="round" />
              <SvgLine {...l4000} stroke={getColor(4000, theme.accent, theme.border)} strokeWidth={3} strokeLinecap="round" />
              <SvgLine {...l5000} stroke={getColor(5000, theme.accent, theme.border)} strokeWidth={3} strokeLinecap="round" />
            </Svg>

            <View style={{ position: 'absolute', alignItems: 'center' }}>
              <Text style={{ color: theme.ink, fontSize: 26, fontWeight: '900' }}>
                {points.toLocaleString('fr-FR')}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 }}>points</Text>
            </View>
          </View>
        </View>
      </LinearGradient>
    </TextureOverlay>
  );
}