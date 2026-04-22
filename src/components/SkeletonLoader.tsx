import { useTheme } from '@/src/context/ThemeContext';
import React, { useEffect, useRef } from 'react';
import { Animated, View, ViewStyle } from 'react-native';

// ── Base skeleton block with animated shimmer ────────────────────────────────

interface SkeletonProps {
  width: number | string;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({ width, height, borderRadius = 8, style }: SkeletonProps) {
  const { theme } = useTheme();
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.7, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: theme.border,
          opacity,
        },
        style,
      ]}
    />
  );
}

// ── Product card skeleton (used in grids / carousels) ────────────────────────

export function SkeletonCard({ width = 140 }: { width?: number }) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        width,
        backgroundColor: theme.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.border,
        overflow: 'hidden',
      }}
    >
      <Skeleton width={width} height={100} borderRadius={0} />
      <View style={{ padding: 10, gap: 8 }}>
        <Skeleton width={width * 0.7} height={12} borderRadius={6} />
        <Skeleton width={width * 0.4} height={10} borderRadius={5} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Skeleton width={width * 0.35} height={14} borderRadius={7} />
          <Skeleton width={28} height={28} borderRadius={8} />
        </View>
      </View>
    </View>
  );
}

// ── List row skeleton (used in list screens) ─────────────────────────────────

export function SkeletonRow() {
  const { theme } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.border,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Skeleton width={44} height={44} borderRadius={12} />
      <View style={{ flex: 1, gap: 6 }}>
        <Skeleton width="70%" height={13} borderRadius={6} />
        <Skeleton width="45%" height={10} borderRadius={5} />
      </View>
      <Skeleton width={60} height={14} borderRadius={7} />
    </View>
  );
}

// ── Horizontal carousel skeleton ─────────────────────────────────────────────

export function SkeletonCarousel({ count = 3, cardWidth = 140 }: { count?: number; cardWidth?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} width={cardWidth} />
      ))}
    </View>
  );
}

// ── Purchase history card skeleton ───────────────────────────────────────────

export function SkeletonPurchaseCard() {
  const { theme } = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.border,
        marginBottom: 12,
        padding: 16,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
        <Skeleton width={80} height={20} borderRadius={8} />
        <Skeleton width={50} height={20} borderRadius={8} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ gap: 6 }}>
          <Skeleton width={120} height={14} borderRadius={6} />
          <Skeleton width={160} height={11} borderRadius={5} />
        </View>
        <Skeleton width={80} height={18} borderRadius={8} />
      </View>
    </View>
  );
}

// ── Product detail skeleton (full-page) ──────────────────────────────────────

export function SkeletonProductDetail() {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.screen }}>
      {/* Hero area */}
      <View style={{ height: 400, alignItems: 'center', justifyContent: 'center' }}>
        <Skeleton width={180} height={180} borderRadius={90} />
      </View>
      {/* Content area */}
      <View style={{ padding: 24, gap: 16, marginTop: -32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width={80} height={12} borderRadius={6} />
            <Skeleton width="80%" height={28} borderRadius={8} />
          </View>
          <Skeleton width={100} height={28} borderRadius={8} />
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} width={20} height={20} borderRadius={4} />
          ))}
        </View>
        <Skeleton width={80} height={32} borderRadius={12} />
        <Skeleton width="100%" height={16} borderRadius={6} />
        <Skeleton width="90%" height={16} borderRadius={6} />
        <Skeleton width="70%" height={16} borderRadius={6} />
      </View>
    </View>
  );
}

// ── Grid skeleton (for favoris 2-column layout) ──────────────────────────────

export function SkeletonGrid({ columns = 2, rows = 3, cardWidth }: { columns?: number; rows?: number; cardWidth?: number }) {
  const computedWidth = cardWidth ?? 160;
  return (
    <View style={{ paddingHorizontal: 16, gap: 16 }}>
      {Array.from({ length: rows }).map((_, r) => (
        <View key={r} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {Array.from({ length: columns }).map((_, c) => (
            <SkeletonCard key={c} width={computedWidth} />
          ))}
        </View>
      ))}
    </View>
  );
}
