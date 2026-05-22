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

const AUTO_DISMISS_MS = 3200;

export default function CvScanPopup({
    product,
    onDismiss,
    theme,
}: CvScanPopupProps) {
    const translateY = useRef(new Animated.Value(120)).current;
    const opacity = useRef(new Animated.Value(0)).current;
    const scaleCheck = useRef(new Animated.Value(0)).current;
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const dismiss = () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        Animated.parallel([
            Animated.timing(translateY, {
                toValue: 120,
                duration: 280,
                useNativeDriver: true,
            }),
            Animated.timing(opacity, { toValue: 0, duration: 280, useNativeDriver: true }),
        ]).start(onDismiss);
    };

    useEffect(() => {
        if (!product) return;

        // Reset
        translateY.setValue(120);
        opacity.setValue(0);
        scaleCheck.setValue(0);

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Slide up + fade in
        Animated.parallel([
            Animated.spring(translateY, {
                toValue: 0,
                tension: 70,
                friction: 11,
                useNativeDriver: true,
            }),
            Animated.timing(opacity, {
                toValue: 1,
                duration: 200,
                useNativeDriver: true,
            }),
        ]).start(() => {
            // Pop the checkmark after card arrives
            Animated.spring(scaleCheck, {
                toValue: 1,
                tension: 100,
                friction: 8,
                useNativeDriver: true,
            }).start();
        });

        timerRef.current = setTimeout(dismiss, AUTO_DISMISS_MS);
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [product]);

    if (!product) return null;

    return (
        <Modal
            transparent
            visible={!!product}
            animationType="none"
            onRequestClose={dismiss}
        >
            {/* Tap-outside to dismiss */}
            <TouchableOpacity
                activeOpacity={1}
                onPress={dismiss}
                style={{ flex: 1, justifyContent: "flex-end", paddingBottom: 40, paddingHorizontal: 16 }}
            >
                <Animated.View
                    style={{
                        transform: [{ translateY }],
                        opacity,
                    }}
                >
                    {/* Stop tap propagation so tapping the card itself doesn't dismiss */}
                    <TouchableOpacity activeOpacity={1} onPress={() => { }}>
                        <View
                            style={{
                                backgroundColor: theme.card,
                                borderRadius: 28,
                                padding: 20,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 16,
                                borderWidth: 1.5,
                                borderColor: "#059669" + "50",
                                shadowColor: "#059669",
                                shadowOffset: { width: 0, height: 8 },
                                shadowOpacity: 0.18,
                                shadowRadius: 24,
                                elevation: 12,
                            }}
                        >
                            {/* Product image or fallback icon */}
                            <View
                                style={{
                                    width: 68,
                                    height: 68,
                                    borderRadius: 18,
                                    backgroundColor: theme.brandSoft,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    overflow: "hidden",
                                    flexShrink: 0,
                                }}
                            >
                                {product.image ? (
                                    <Image
                                        source={{ uri: product.image }}
                                        style={{ width: "90%", height: "90%" }}
                                        resizeMode="contain"
                                    />
                                ) : (
                                    <Feather name="package" size={30} color={theme.brand} />
                                )}
                            </View>

                            {/* Text */}
                            <View style={{ flex: 1, gap: 4 }}>
                                {/* "Ajouté au panier" label */}
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                    <View
                                        style={{
                                            backgroundColor: "#059669" + "18",
                                            borderRadius: 6,
                                            paddingHorizontal: 7,
                                            paddingVertical: 2,
                                        }}
                                    >
                                        <Text style={{ color: "#059669", fontSize: 10, fontWeight: "900", letterSpacing: 0.5 }}>
                                            SCANNÉ · CV
                                        </Text>
                                    </View>
                                </View>

                                <Text
                                    style={{
                                        color: theme.ink,
                                        fontSize: 16,
                                        fontWeight: "900",
                                        lineHeight: 20,
                                    }}
                                    numberOfLines={2}
                                >
                                    {product.name}
                                </Text>

                                <Text style={{ color: theme.muted, fontSize: 13, fontWeight: "700" }}>
                                    {product.price.toLocaleString("fr-FR")} DA
                                </Text>
                            </View>

                            {/* Animated checkmark */}
                            <Animated.View
                                style={{
                                    width: 44,
                                    height: 44,
                                    borderRadius: 22,
                                    backgroundColor: "#059669",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                    transform: [{ scale: scaleCheck }],
                                }}
                            >
                                <Feather name="check" size={22} color="#FFF" />
                            </Animated.View>
                        </View>
                    </TouchableOpacity>

                    {/* Progress bar */}
                    <ProgressBar durationMs={AUTO_DISMISS_MS} color="#059669" />
                </Animated.View>
            </TouchableOpacity>
        </Modal>
    );
}

// Thin auto-dismiss progress bar
function ProgressBar({ durationMs, color }: { durationMs: number; color: string }) {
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
                backgroundColor: color + "25",
                borderRadius: 2,
                marginTop: 10,
                marginHorizontal: 4,
                overflow: "hidden",
            }}
        >
            <Animated.View
                style={{
                    height: "100%",
                    backgroundColor: color,
                    borderRadius: 2,
                    width: width.interpolate({
                        inputRange: [0, 1],
                        outputRange: ["0%", "100%"],
                    }),
                }}
            />
        </View>
    );
} 