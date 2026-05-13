import { productsApi } from "@/src/api/products";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { formatDA } from "@/src/utils/format";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Dimensions,
  GestureResponderEvent,
  Image,
  PanResponder,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const DISPLAY_DURATION = 5000;
const PROGRESS_INTERVAL = 50;
const { width: SCREEN_WIDTH } = Dimensions.get("window");

const RECOMMENDED_IDS = [5, 16, 29, 39, 95];

interface RecommendationCarouselProps {
  recommendedIds?: number[];
}


import { useRouter } from "expo-router";

export default function RecommendationCarousel({
  recommendedIds = RECOMMENDED_IDS,
}: RecommendationCarouselProps) {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { addToCart, getQuantity, incrementItem } = useCart();
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    productsApi
      .getAll()
      .then((data) => {
        const all = (Array.isArray(data) ? data : []).map((p: any) =>
          mapBackendProduct(p),
        );
        const filtered = recommendedIds
          .map((id) => all.find((p) => p.id === String(id)))
          .filter(Boolean) as Product[];
        setProducts(filtered.length > 0 ? filtered : all.slice(0, 5));
      })
      .catch(() => {
        setProducts([]);
      });
  }, [recommendedIds]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isExpanded, setIsExpanded] = useState(true);
  const [isPaused, setIsPaused] = useState(false);

  const progress = useRef(new Animated.Value(0)).current;
  const progressVal = useRef(0);
  const progressAnim = useRef<ReturnType<typeof setInterval> | null>(null);

  const expandAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const panX = useRef(new Animated.Value(0)).current;

  const goToIndex = useCallback(
    (newIndex: number, direction: "left" | "right" = "left") => {
      const fromX = direction === "left" ? 60 : -60;
      slideAnim.setValue(fromX);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 120,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setCurrentIndex(newIndex);
        progressVal.current = 0;
        progress.setValue(0);
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.spring(slideAnim, {
            toValue: 0,
            tension: 80,
            friction: 10,
            useNativeDriver: true,
          }),
        ]).start();
      });
    },
    [fadeAnim, slideAnim, progress],
  );

  const startProgress = useCallback(() => {
    if (progressAnim.current) clearInterval(progressAnim.current);
    progressAnim.current = setInterval(() => {
      if (isPaused) return;
      progressVal.current += PROGRESS_INTERVAL / DISPLAY_DURATION;
      progress.setValue(progressVal.current);
      if (progressVal.current >= 1) {
        progressVal.current = 0;
        setCurrentIndex((prev) => {
          const next = (prev + 1) % products.length;
          goToIndex(next, "left");
          return prev;
        });
      }
    }, PROGRESS_INTERVAL);
  }, [isPaused, products.length, progress, goToIndex]);

  useEffect(() => {
    startProgress();
    return () => {
      if (progressAnim.current) clearInterval(progressAnim.current);
    };
  }, [isPaused, currentIndex, startProgress]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 10 && Math.abs(g.dy) < 30,
      onPanResponderGrant: () => setIsPaused(true),
      onPanResponderMove: Animated.event([null, { dx: panX }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, g) => {
        setIsPaused(false);
        if (g.dx < -40) {
          setCurrentIndex((prev) => {
            const next = (prev + 1) % products.length;
            goToIndex(next, "left");
            return prev;
          });
        } else if (g.dx > 40) {
          setCurrentIndex((prev) => {
            const next = (prev - 1 + products.length) % products.length;
            goToIndex(next, "right");
            return prev;
          });
        }
        Animated.spring(panX, { toValue: 0, useNativeDriver: false }).start();
      },
    }),
  ).current;

  const toggleExpand = () => {
    const toValue = isExpanded ? 0 : 1;
    Animated.spring(expandAnim, {
      toValue,
      tension: 60,
      friction: 10,
      useNativeDriver: false,
    }).start();
    setIsExpanded(!isExpanded);
  };

  const product = products[currentIndex];
  if (!product || products.length === 0) return null;

  const qty = getQuantity(product.id);

  const expandedHeight = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [56, 148],
  });

  const contentOpacity = expandAnim.interpolate({
    inputRange: [0, 0.6, 1],
    outputRange: [0, 0, 1],
  });

  const chevronRotate = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["180deg", "0deg"],
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        bottom: 12,
        left: 12,
        right: 12,
        height: expandedHeight,
        borderRadius: 20,
        overflow: "hidden",
        shadowColor: C.black,
        shadowOpacity: isDark ? 0.4 : 0.15,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 8 },
        elevation: 12,
        zIndex: 50,
      }}
    >
      <LinearGradient
        colors={
          isDark
            ? ["rgba(10,20,15,0.96)", "rgba(6,30,18,0.98)"]
            : ["rgba(255,255,255,0.97)", "rgba(245,252,248,0.99)"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flex: 1,
          borderWidth: 1,
          borderColor: isDark ? "rgba(34,197,94,0.2)" : "rgba(34,197,94,0.15)",
          borderRadius: 20,
        }}
      >
        <TouchableOpacity
          onPress={toggleExpand}
          activeOpacity={0.9}
          style={{
            height: 56,
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            gap: 10,
          }}
        >
          <View
            style={{
              backgroundColor: theme.brandSoft,
              width: 28,
              height: 28,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="zap" size={14} color={theme.brand} />
          </View>

          <Text
            style={{
              color: theme.ink,
              fontSize: 12,
              fontWeight: "900",
              letterSpacing: 1.5,
              textTransform: "uppercase",
              flex: 1,
            }}
          >
            {t("cart.recommended").toUpperCase()}
          </Text>

          <View
            style={{
              flexDirection: "row",
              gap: 6,
              alignItems: "center",
              marginRight: 8,
            }}
          >
            {products.map((_, i) => (
              <TouchableOpacity
                key={i}
                onPress={() =>
                  goToIndex(i, i > currentIndex ? "left" : "right")
                }
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <View
                  style={{
                    width: i === currentIndex ? 16 : 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor:
                      i === currentIndex ? theme.brand : theme.border,
                  }}
                />
              </TouchableOpacity>
            ))}
          </View>

          <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
            <Feather name="chevron-down" size={18} color={theme.muted} />
          </Animated.View>
        </TouchableOpacity>

        <View
          style={{
            height: 3,
            backgroundColor: theme.border,
            marginHorizontal: 16,
          }}
        >
          <Animated.View
            style={{
              height: "100%",
              borderRadius: 2,
              backgroundColor: theme.brand,
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ["0%", "100%"],
              }),
            }}
          />
        </View>

        <Animated.View
          {...panResponder.panHandlers}
          style={{
            opacity: contentOpacity,
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 10,
            gap: 12,
            transform: [
              {
                translateX: panX.interpolate({
                  inputRange: [-100, 0, 100],
                  outputRange: [-20, 0, 20],
                  extrapolate: "clamp",
                }),
              },
            ],
          }}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
          <Animated.View
            style={{
              opacity: fadeAnim,
              transform: [{ translateX: slideAnim }],
              flexDirection: "row",
              alignItems: "center",
              flex: 1,
              gap: 12,
            }}
          >
            <TouchableOpacity
              onPress={() => router.push(`/(cart)/product/${product.id}` as any)}
              activeOpacity={0.7}
              style={{
                flexDirection: "row",
                alignItems: "center",
                flex: 1,
                gap: 12,
              }}
            >
 <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 14,
                        backgroundColor: theme.bg
                          ? "transparent"
                          : theme.brandSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {product.image ? (
                        <Image
                          source={{ uri: product.image }}
                          style={{
                            width: "100%",
                            height: "100%",
                          }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Feather
                          name={
                            typeof product.icon === "string"
                              ? (product.icon as any)
                              : "package"
                          }
                          size={22}
                          color={theme.brand}
                        />
                      )}
                    </View>

            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: theme.ink,
                  fontSize: 14,
                  fontWeight: "800",
                  marginBottom: 2,
                }}
                numberOfLines={1}
              >
                {product.name}
              </Text>
              <Text
                style={{ color: theme.muted, fontSize: 11, fontWeight: "600" }}
              >
                {product.unit}
              </Text>
              </View>
            </TouchableOpacity>

            <View style={{ alignItems: "flex-end", gap: 6 }}>
                <Text
                style={{ color: theme.brand, fontSize: 16, fontWeight: "900" }}
              >
                {formatDA(product.price)}
              </Text>
              {qty === 0 ? (
                <TouchableOpacity
                  onPress={() => addToCart(product)}
                  activeOpacity={0.85}
                  style={{
                    backgroundColor: theme.brand,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Feather name="plus" size={12} color={C.white} />
                  <Text
                    style={{ color: C.white, fontSize: 12, fontWeight: "800" }}
                  >
                    {t("cart.add")}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: theme.brandSoft,
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    gap: 8,
                    borderWidth: 1,
                    borderColor: isDark
                      ? "rgba(34,197,94,0.2)"
                      : "rgba(34,197,94,0.15)",
                  }}
                >
                  <Feather name="check" size={12} color={theme.brand} />
                  <Text
                    style={{
                      color: theme.brand,
                      fontSize: 12,
                      fontWeight: "900",
                    }}
                  >
                    x{qty}
                  </Text>
                </View>
              )}
            </View>
          </Animated.View>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}
