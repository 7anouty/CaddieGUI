import { productsApi } from "@/src/api/products";
import BarcodeScanner from "@/src/components/scanner/BarcodeScanner";
import ProductOverlay, {
    AllergenStatus,
} from "@/src/components/scanner/ProductOverlay";
import ScannerCartSidebar from "@/src/components/scanner/ScannerCartSidebar";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { UserCtx } from "@/src/context/UserContext";
import { mapBackendProduct, Product } from "@/src/data/products";
import { C } from "@/src/theme";
import { checkAllergens } from "@/src/utils/allergens";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useCallback, useContext, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Animated,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ScannerScreen() {
    const { t } = useTranslation();
    const { theme, isDark } = useTheme();
    const {
        cart,
        addToCart,
        incrementItem,
        decrementItem,
        removeItem,
        totalItems,
        totalPrice,
    } = useCart();
    const userCtx = useContext(UserCtx);
    const router = useRouter();

    const [scannedProduct, setScannedProduct] = useState<Product | null>(null);
    const [allergenStatus, setAllergenStatus] =
        useState<AllergenStatus>("unknown");
    const [matchingAllergens, setMatchingAllergens] = useState<string[]>([]);
    const [isScanning, setIsScanning] = useState(true);
    const [showCartSidebar, setShowCartSidebar] = useState(false);

    // Green flash animation for add confirmation
    const flashAnim = useRef(new Animated.Value(0)).current;

    const triggerAddConfirmation = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        Animated.sequence([
            Animated.timing(flashAnim, {
                toValue: 1,
                duration: 150,
                useNativeDriver: true,
            }),
            Animated.timing(flashAnim, {
                toValue: 0,
                duration: 400,
                useNativeDriver: true,
            }),
        ]).start();
    }, [flashAnim]);

    const handleBarcodeScanned = useCallback(
        async (barcode: string) => {
            try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const raw = await productsApi.getByBarcode(barcode);
                if (!raw) return;
                const product = mapBackendProduct(raw as Record<string, any>);
                setScannedProduct(product);

                // Check allergens
                const userAllergies = userCtx?.client?.allergies ?? [];
                const allergiesStr = userAllergies.map((a) => String(a));
                const ingredientsStr = (product.ingredients ?? []).map((i) =>
                    String(i),
                );

                if (ingredientsStr.length === 0) {
                    setAllergenStatus("unknown");
                    setMatchingAllergens([]);
                } else if (allergiesStr.length === 0) {
                    setAllergenStatus("safe");
                    setMatchingAllergens([]);
                } else {
                    const result = checkAllergens(ingredientsStr, allergiesStr);
                    setAllergenStatus(result.status);
                    setMatchingAllergens(result.matchingIngredients);
                }
            } catch {
                // Product not found or network error -- ignore silently
            }
        },
        [userCtx?.client?.allergies],
    );

    const handleAddToCart = useCallback(() => {
        if (!scannedProduct) return;
        addToCart(scannedProduct);
        triggerAddConfirmation(); 
        setScannedProduct(null);
    }, [scannedProduct, addToCart, triggerAddConfirmation]);

    const handleDismiss = useCallback(() => {
        setScannedProduct(null);
    }, []);

    return (
        <SafeAreaView
            style={[styles.container, { backgroundColor: "#000" }]}
            edges={["top"]}
        >
            {/* Top bar with back button and cart mini-bar */}
            <View style={styles.topBar}>
                <TouchableOpacity
                    onPress={() => router.back()}
                    style={[styles.backBtn, { backgroundColor: "rgba(0,0,0,0.5)" }]}
                >
                    <Feather name="arrow-left" size={20} color={C.white} />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => setShowCartSidebar(true)}
                    style={styles.cartMiniBar}
                >
                    <View style={styles.cartMiniInner}>
                        <Feather name="shopping-cart" size={16} color={C.white} />
                        {totalItems > 0 && (
                            <View style={styles.cartBadge}>
                                <Text style={styles.cartBadgeText}>{totalItems}</Text>
                            </View>
                        )}
                    </View>
                    <Text style={styles.cartMiniTotal}>
                        {totalPrice.toLocaleString("fr-FR")} DA
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Camera scanner */}
            <BarcodeScanner
                onBarcodeScanned={handleBarcodeScanned}
                isActive={isScanning && !scannedProduct}
            />

            {/* Green fl ash confirmation overlay */}
            <Animated.View
                pointerEvents="none"
                style={[
                    StyleSheet.absoluteFillObject,
                    {
                        backgroundColor: "#059669",
                        opacity: flashAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 0.3],
                        }),
                    },
                ]}
            />

            {/* Product overlay */}
            <ProductOverlay
                product={scannedProduct}
                onAddToCart={handleAddToCart}
                onAddAnyway={handleAddToCart}
                onDismiss={handleDismiss}
                allergenStatus={allergenStatus}
                matchingAllergens={matchingAllergens}
            />

            {/* Cart sidebar */}
            <ScannerCartSidebar
                visible={showCartSidebar}
                items={cart}
                onClose={() => setShowCartSidebar(false)}
                onIncrement={(id) => incrementItem(id as any)}
                onDecrement={(id) => decrementItem(id as any)}
                onRemove={(id) => removeItem(id as any)}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    topBar: {
        position: "absolute",
        top: 50,
        left: 16,
        right: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        zIndex: 50,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    cartMiniBar: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: "rgba(0,0,0,0.6)",
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.15)",
    },
    cartMiniInner: {
        flexDirection: "row",
        alignItems: "center",
        position: "relative",
    },
    cartBadge: {
        position: "absolute",
        top: -8,
        right: -10,
        backgroundColor: "#059669",
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 4,
    },
    cartBadgeText: {
        color: "#FFFFFF",
        fontSize: 10,
        fontWeight: "800",
    },
    cartMiniTotal: {
        color: "#FFFFFF",
        fontSize: 14,
        fontWeight: "800",
    },
});
