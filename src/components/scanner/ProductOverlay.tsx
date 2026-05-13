import { useTheme } from "@/src/context/ThemeContext";
import { Product } from "@/src/data/products";
import { formatDA } from "@/src/utils/format";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
    Animated,
    Image,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export type AllergenStatus = "safe" | "warning" | "unknown";

interface ProductOverlayProps {
    product: Product | null;
    onAddToCart: () => void;
    onDismiss: () => void;
    allergenStatus: AllergenStatus;
    matchingAllergens?: string[];
    // When warning, show "Add Anyway" instead of normal "Add"
    onAddAnyway?: () => void;
}

const AUTO_DISMISS_MS = 8000;

export default function ProductOverlay({
    product,
    onAddToCart,
    onDismiss,
    allergenStatus,
    matchingAllergens = [],
    onAddAnyway,
}: ProductOverlayProps) {
    const { t } = useTranslation();
    const { theme, isDark } = useTheme();
    const slideAnim = useRef(new Animated.Value(300)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (product) {
            Animated.parallel([
                Animated.spring(slideAnim, {
                    toValue: 0,
                    stiffness: 200,
                    damping: 25,
                    mass: 0.8,
                    useNativeDriver: true,
                }),
                Animated.timing(opacityAnim, {
                    toValue: 1,
                    duration: 200,
                    useNativeDriver: true,
                }),
            ]).start();

            // Auto-dismiss after 8 seconds
            timerRef.current = setTimeout(() => {
                onDismiss();
            }, AUTO_DISMISS_MS);
        } else {
            Animated.parallel([
                Animated.timing(slideAnim, {
                    toValue: 300,
                    duration: 200,
                    useNativeDriver: true,
                }),
                Animated.timing(opacityAnim, {
                    toValue: 0,
                    duration: 200,
                    useNativeDriver: true,
                }),
            ]).start();
        }

        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [product, slideAnim, opacityAnim, onDismiss]);

    if (!product) return null;

    const hasImage = product.image && typeof product.image === "string";
    const isWarning = allergenStatus === "warning";
    const isSafe = allergenStatus === "safe";

    // Labels for display
    const COMPOSANT_LABELS: Record<string, string> = {
        EAU: "Eau",
        SUCRE: "Sucre",
        AROME: "Arome",
        COLORANT: "Colorant",
    };

    const displayAllergens = matchingAllergens.map(
        (a) => COMPOSANT_LABELS[a] || a,
    );

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    transform: [{ translateY: slideAnim }],
                    opacity: opacityAnim,
                },
            ]}
        >
            <View
                style={[
                    styles.card,
                    {
                        backgroundColor: isDark
                            ? "rgba(25, 33, 29, 0.95)"
                            : "rgba(255, 255, 255, 0.95)",
                        borderColor: isWarning
                            ? C.danger
                            : isSafe
                                ? C.brand
                                : theme.border,
                        borderWidth: isWarning ? 2 : 1,
                    },
                ]}
            >
                {/* Close button */}
                <TouchableOpacity
                    onPress={onDismiss}
                    style={[styles.closeBtn, { backgroundColor: theme.mutedSubtle }]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Feather name="x" size={16} color={theme.muted} />
                </TouchableOpacity>

                {/* Allergen warning banner */}
                {isWarning && (
                    <View style={styles.warningBanner}>
                        <Feather name="alert-triangle" size={16} color={C.white} />
                        <View style={{ flex: 1 }}>
                            <Text style={styles.warningTitle}>
                                {t("cart.allergenDetected")}
                            </Text>
                            <Text style={styles.warningText}>
                                {t("cart.containsAllergens", { allergens: displayAllergens.join(", ") })}
                            </Text>
                        </View>
                    </View>
                )}

                {/* Product info */}
                <View style={styles.productRow}>
                    {/* Product image or icon */}
                    <View
                        style={[
                            styles.imageContainer,
                            {
                                backgroundColor: hasImage
                                    ? "transparent"
                                    : theme.brandSoft,
                                borderColor: theme.mutedSubtle,
                            },
                        ]}
                    >
                        {hasImage ? (
                            <Image
                                source={{ uri: product.image }}
                                style={styles.productImage}
                                resizeMode="contain"
                            />
                        ) : (
                            <Feather
                                name={
                                    (typeof product.icon === "string"
                                        ? product.icon
                                        : "package") as any
                                }
                                size={28}
                                color={theme.brand}
                            />
                        )}
                    </View>

                    <View style={styles.infoContainer}>
                        <Text
                            style={[styles.productName, { color: theme.ink }]}
                            numberOfLines={2}
                        >
                            {product.name}
                        </Text>
                        <Text style={[styles.productPrice, { color: theme.brand }]}>
                            {formatDA(product.price)}
                        </Text>
                        {product.weight && (
                            <Text style={[styles.productWeight, { color: theme.muted }]}>
                                {product.weight}
                            </Text>
                        )}
                    </View>

                    {/* Allergen status badge */}
                    <View style={styles.badgeContainer}>
                        {isSafe && (
                            <View
                                style={[
                                    styles.statusBadge,
                                    { backgroundColor: "rgba(5, 150, 105, 0.15)" },
                                ]}
                            >
                                <Feather name="check-circle" size={16} color={C.brand} />
                                <Text style={[styles.badgeText, { color: C.brand }]}>
                                    {t("cart.allergenSafe")}
                                </Text>
                            </View>
                        )}
                        {isWarning && (
                            <View
                                style={[
                                    styles.statusBadge,
                                    { backgroundColor: C.dangerSoft },
                                ]}
                            >
                                <Feather name="alert-circle" size={16} color={C.danger} />
                                <Text style={[styles.badgeText, { color: C.danger }]}>
                                    {t("cart.allergenAlert")}
                                </Text>
                            </View>
                        )}
                        {allergenStatus === "unknown" && (
                            <View
                                style={[
                                    styles.statusBadge,
                                    { backgroundColor: C.goldSoft },
                                ]}
                            >
                                <Feather name="help-circle" size={16} color={C.gold} />
                                <Text style={[styles.badgeText, { color: C.gold }]}>
                                    {t("cart.allergenNA")}
                                </Text>
                            </View>
                        )}
                    </View>
                </View>

                {/* Action buttons */}
                <View style={styles.actions}>
                    {isWarning ? (
                        <>
                            <TouchableOpacity
                                onPress={onDismiss}
                                style={[
                                    styles.actionBtn,
                                    styles.cancelBtn,
                                    { borderColor: theme.border },
                                ]}
                            >
                                <Feather name="x" size={16} color={theme.ink} />
                                <Text style={[styles.actionText, { color: theme.ink }]}>
                                    {t("common.cancel")}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={onAddAnyway ?? onAddToCart}
                                style={[
                                    styles.actionBtn,
                                    styles.addAnywayBtn,
                                ]}
                            >
                                <Feather name="alert-triangle" size={16} color={C.white} />
                                <Text style={[styles.actionText, { color: C.white }]}>
                                    {t("cart.addAnyway")}
                                </Text>
                            </TouchableOpacity>
                        </>
                    ) : (
                        <TouchableOpacity
                            onPress={onAddToCart}
                            style={[styles.actionBtn, styles.addBtn]}
                        >
                            <Feather name="shopping-cart" size={16} color={C.white} />
                            <Text style={[styles.actionText, { color: C.white }]}>
                                {t("cart.addToCart")}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: "absolute",
        bottom: 24,
        left: 16,
        right: 16,
        zIndex: 100,
    },
    card: {
        borderRadius: 20,
        padding: 16,
        shadowColor: "#000",
        shadowOpacity: 0.25,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: -4 },
        elevation: 12,
    },
    closeBtn: {
        position: "absolute",
        top: 12,
        right: 12,
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
    },
    warningBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: "#EF4444",
        borderRadius: 12,
        padding: 12,
        marginBottom: 12,
    },
    warningTitle: {
        color: "#FFFFFF",
        fontSize: 14,
        fontWeight: "800",
    },
    warningText: {
        color: "rgba(255,255,255,0.9)",
        fontSize: 12,
        fontWeight: "600",
        marginTop: 2,
    },
    productRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    imageContainer: {
        width: 64,
        height: 64,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        overflow: "hidden",
    },
    productImage: {
        width: 64,
        height: 64,
        borderRadius: 14,
    },
    infoContainer: {
        flex: 1,
        paddingRight: 8,
    },
    productName: {
        fontSize: 16,
        fontWeight: "800",
        lineHeight: 20,
    },
    productPrice: {
        fontSize: 18,
        fontWeight: "900",
        marginTop: 4,
    },
    productWeight: {
        fontSize: 12,
        fontWeight: "600",
        marginTop: 2,
    },
    badgeContainer: {
        alignItems: "flex-end",
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 10,
    },
    badgeText: {
        fontSize: 12,
        fontWeight: "700",
    },
    actions: {
        flexDirection: "row",
        gap: 10,
        marginTop: 14,
    },
    actionBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
        borderRadius: 14,
    },
    addBtn: {
        backgroundColor: "#059669",
    },
    cancelBtn: {
        borderWidth: 1,
    },
    addAnywayBtn: {
        backgroundColor: "#EF4444",
    },
    actionText: {
        fontSize: 14,
        fontWeight: "700",
    },
});
