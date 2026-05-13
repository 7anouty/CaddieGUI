import { useTheme } from "@/src/context/ThemeContext";
import { C } from "@/src/theme";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  ImageSourcePropType,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  TouchableOpacity,
  View,
  Text,
} from "react-native";
import { useRouter } from "expo-router";
import { offresApi } from "@/src/api/offres";

const STATIC_BANNERS: { [key: string]: ImageSourcePropType } = {
  "1": require("@/assets/banners/banner2.png"),
  "2": require("@/assets/banners/banner3.png"),
  "3": require("@/assets/banners/banner.jpg"),
  default: require("@/assets/banners/banner.jpg"),
};

export default function OffersBanner() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const ref = useRef<ScrollView>(null);
  const [idx, setIdx] = useState(0);
  const [bannerW, setBannerW] = useState(0);
  const [offres, setOffres] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await offresApi.getAll();
        if (Array.isArray(res) && res.length > 0) {
          setOffres(res);
        }
      } catch (err) {
        console.error("Failed to fetch banners from API", err);
      }
    })();
  }, []);

  const onLayout = (e: LayoutChangeEvent) => {
    setBannerW(e.nativeEvent.layout.width);
  };

  useEffect(() => {
    if (bannerW > 0) {
      ref.current?.scrollTo({ x: idx * bannerW, animated: false });
    }
  }, [bannerW]);

  useEffect(() => {
    if (bannerW <= 0 || offres.length <= 1) return;
    const t = setInterval(() => {
      const next = (idx + 1) % offres.length;
      ref.current?.scrollTo({ x: next * bannerW, animated: true });
      setIdx(next);
    }, 5000);
    return () => clearInterval(t);
  }, [idx, bannerW, offres.length]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (bannerW <= 0) return;
    const newIdx = Math.round(e.nativeEvent.contentOffset.x / bannerW);
    if (newIdx !== idx) setIdx(newIdx);
  };

  const handlePress = (offreId: string) => {
    router.push(`/(cart)/offre/${offreId}` as any);
  };

  const bannerHeight = Math.min(Math.max(180, bannerW * 0.4), 380);

  if (offres.length === 0) return null;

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
          {offres.map((o, i) => (
            <TouchableOpacity
              key={o.idOffre ?? o.id ?? i}
              activeOpacity={0.9}
              onPress={() => handlePress(o.idOffre ?? o.id)}
            >
              <Image
                source={
                  o.offreImg
                    ? { uri: o.offreImg }
                    : (STATIC_BANNERS[(o.idOffre ?? o.id).toString()] ??
                      STATIC_BANNERS.default)
                }
                style={{
                  width: bannerW,
                  height: bannerHeight,
                  borderRadius: 24,
                }}
                resizeMode="cover"
              />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {offres.length > 1 && (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 8,
            marginTop: 16,
          }}
        >
          {offres.map((_, i) => (
            <TouchableOpacity
              key={i}
              activeOpacity={0.8}
              onPress={() => {
                ref.current?.scrollTo({ x: i * bannerW, animated: true });
                setIdx(i);
              }}
            >
              <View
                style={{
                  width: i === idx ? 28 : 8,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: i === idx ? theme.brand : theme.border,
                  transform: [{ scale: i === idx ? 1 : 0.9 }],
                }}
              />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}
