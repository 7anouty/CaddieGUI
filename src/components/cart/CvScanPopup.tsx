import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef } from "react";
import {
    Animated,
    Image,
    Modal,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

interface CvScanPopupProps {
  product: { name: string; image?: string; price: number } | null;
  onDismiss: () => void;
  theme: any;
}

const AUTO_DISMISS_MS = 3500;

export default function CvScanPopup({ product, onDismiss, theme }: CvScanPopupProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.88)).current;
  const scaleCheck = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 260, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 0.92, duration: 260, useNativeDriver: true }),
    ]).start(onDismiss);
  };

  useEffect(() => {
    if (!product) return;

    opacity.setValue(0);
    scale.setValue(0.88);
    scaleCheck.setValue(0);

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, tension: 72, friction: 11, useNativeDriver: true }),
    ]).start(() => {
      Animated.spring(scaleCheck, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }).start();
    });

    timerRef.current = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [product]);

  if (!product) return null;

  return (
    <Modal transparent visible animationType="none" onRequestClose={dismiss}>
      <Animated.View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.82)",
          alignItems: "center",
          justifyContent: "center",
          padding: 28,
          opacity,
        }}
      >
        <Animated.View
          style={{
            width: "100%",
            maxWidth: 420,
            transform: [{ scale }],
          }}
        >
          {/* Green glow ring */}
          <View
            style={{
              alignItems: "center",
              marginBottom: 32,
            }}
          >
            <View
              style={{
                width: 140,
                height: 140,
                borderRadius: 70,
                backgroundColor: "#05966918",
                borderWidth: 2,
                borderColor: "#05966940",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 108,
                  height: 108,
                  borderRadius: 54,
                  backgroundColor: "#05966928",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                {product.image ? (
                  <Image
                    source={{ uri: product.image }}
                    style={{ width: "100%", height: "100%" }}
                    resizeMode="cover"
                  />
                ) : (
                  <Feather name="package" size={48} color="#059669" />
                )}
              </View>
            </View>

            {/* Floating checkmark badge */}
            <Animated.View
              style={{
                position: "absolute",
                bottom: 0,
                right: "28%",
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: "#059669",
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 3,
                borderColor: "#000",
                transform: [{ scale: scaleCheck }],
              }}
            >
              <Feather name="check" size={20} color="#FFF" />
            </Animated.View>
          </View>

          {/* Label */}
          <View style={{ alignItems: "center", gap: 10, marginBottom: 32 }}>
            <View
              style={{
                backgroundColor: "#05966920",
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 5,
                borderWidth: 1,
                borderColor: "#05966940",
              }}
            >
              <Text style={{ color: "#059669", fontSize: 11, fontWeight: "900", letterSpacing: 1.2 }}>
                SCANNÉ PAR CAMÉRA · CV
              </Text>
            </View>

            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 26,
                fontWeight: "900",
                textAlign: "center",
                lineHeight: 32,
              }}
            >
              {product.name}
            </Text>

            <Text
              style={{
                color: "#059669",
                fontSize: 22,
                fontWeight: "900",
              }}
            >
              {product.price.toLocaleString("fr-FR")} DA
            </Text>

            <Text
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: 13,
                fontWeight: "600",
                textAlign: "center",
              }}
            >
              Ajouté automatiquement à votre panier
            </Text>
          </View>

          {/* Progress bar */}
          <ProgressBar durationMs={AUTO_DISMISS_MS} />

          {/* Dismiss button */}
          <TouchableOpacity
            onPress={dismiss}
            activeOpacity={0.8}
            style={{
              marginTop: 20,
              backgroundColor: "rgba(255,255,255,0.1)",
              borderRadius: 16,
              paddingVertical: 14,
              alignItems: "center",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.15)",
            }}
          >
            <Text style={{ color: "rgba(255,255,255,0.8)", fontWeight: "800", fontSize: 15 }}>
              OK
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

function ProgressBar({ durationMs }: { durationMs: number }) {
  const width = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    width.setValue(1);
    Animated.timing(width, {
      toValue: 0,
      duration: durationMs,
      useNativeDriver: false,
    }).start();
  }, []);

  return (
    <View
      style={{
        height: 3,
        backgroundColor: "rgba(255,255,255,0.12)",
        borderRadius: 2,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          height: "100%",
          backgroundColor: "#059669",
          borderRadius: 2,
          width: width.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }}
      />
    </View>
  );
}