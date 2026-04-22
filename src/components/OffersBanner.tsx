import { useTheme } from '@/src/context/ThemeContext';
import { C } from '@/src/theme';
import { useEffect, useRef, useState } from 'react';
import { Image, ImageSourcePropType, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView, TouchableOpacity, View } from 'react-native';

const OFFERS: { id: number; image: ImageSourcePropType }[] = [
  { id: 2, image: require('@/assets/banners/banner2.png') },
  { id: 3, image: require('@/assets/banners/banner3.png') },
  { id: 4, image: require('@/assets/banners/banner.jpg') },
];

export default function OffersBanner() {
  const { theme, isDark } = useTheme();
  const ref = useRef<ScrollView>(null);
  const [idx, setIdx] = useState(0);
  const [bannerW, setBannerW] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => {
    setBannerW(e.nativeEvent.layout.width);
  };

  useEffect(() => {
    if (bannerW > 0) {
      ref.current?.scrollTo({ x: idx * bannerW, animated: false });
    }
  }, [bannerW]);

  useEffect(() => {
    if (bannerW <= 0) return;
    const t = setInterval(() => {
      const next = (idx + 1) % OFFERS.length;
      ref.current?.scrollTo({ x: next * bannerW, animated: true });
      setIdx(next);
    }, 5000);
    return () => clearInterval(t);
  }, [idx, bannerW]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (bannerW <= 0) return;
    const newIdx = Math.round(e.nativeEvent.contentOffset.x / bannerW);
    if (newIdx !== idx) setIdx(newIdx);
  };

  const bannerHeight = Math.min(Math.max(180, bannerW * 0.4), 380);

  return (
    <View style={{ marginHorizontal: 16, marginTop: 16 }} onLayout={onLayout}>
      {bannerW > 0 && (
        <ScrollView
          ref={ref}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          snapToInterval={bannerW}
          decelerationRate="fast"
          onMomentumScrollEnd={onScroll}
          style={{
            borderRadius: 24,
            height: bannerHeight,
            backgroundColor: theme.surfaceElevated,
            borderWidth: 1,
            borderColor: theme.border,
            shadowColor: C.black,
            shadowOpacity: isDark ? 0.3 : 0.05,
            shadowRadius: 15,
            shadowOffset: { width: 0, height: 10 },
          }}
        >
          {OFFERS.map(o => (
            <Image
              key={o.id}
              source={o.image}
              style={{
                width: bannerW,
                height: bannerHeight,
                borderRadius: 24
              }}
              resizeMode="cover"
            />
          ))}
        </ScrollView>
      )}

      <View style={{
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        marginTop: 16
      }}>
        {OFFERS.map((_, i) => (
          <TouchableOpacity
            key={i}
            activeOpacity={0.8}
            onPress={() => {
              ref.current?.scrollTo({ x: i * bannerW, animated: true });
              setIdx(i);
            }}
          >
            <View style={{
              width: i === idx ? 28 : 8,
              height: 6,
              borderRadius: 3,
              backgroundColor: i === idx ? theme.brand : theme.border,
              transform: [{ scale: i === idx ? 1 : 0.9 }],
            }} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
