import { TextureOverlay } from "@/src/components/TextureOverlay";
import { Product } from "@/src/data/products";
import { Feather, FontAwesome } from "@expo/vector-icons";
import React from "react";
import { Dimensions, Image, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "@/src/context/AuthContext";
import { checkProductAllergens } from "@/src/utils/allergens";
import { useTranslation } from "react-i18next";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const COLUMN_COUNT = 2;
const CARD_MARGIN = 8;
export const FAV_CARD_WIDTH =
    (SCREEN_WIDTH - 32 - CARD_MARGIN * (COLUMN_COUNT - 1)) / COLUMN_COUNT;

interface FavoriteProductCardProps {
    product: Product;
    onToggleFavorite: (p: Product) => void;
    onPress: () => void;
    onAddToCart: (p: Product) => void;
    theme: any;
    isDark: boolean;
}

export function FavoriteProductCard({
    product,
    onToggleFavorite,
    onPress,
    onAddToCart,
    theme,
    isDark,
}: FavoriteProductCardProps) {
    const { client } = useAuth();
    const { t } = useTranslation();
    const userAllergies = client?.allergies || [];
    const allergenResult = checkProductAllergens(product, userAllergies);
    const hasAllergenWarning = allergenResult.status === "warning";

    return (
        <TextureOverlay
            style={{
                width: FAV_CARD_WIDTH,
                backgroundColor: theme.card,
                borderTopLeftRadius: 32,
                borderTopRightRadius: 8,
                borderBottomLeftRadius: 8,
                borderBottomRightRadius: 32,
                padding: 8,
                borderWidth: 1,
                borderColor: theme.border,
                marginBottom: 16,
                shadowColor: theme.brand,
                shadowOpacity: isDark ? 0.3 : 0.04,
                shadowRadius: 15,
                shadowOffset: { width: 0, height: 6 },
                elevation: 3,
            }}
        >
            <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
                {/* ── Thumbnail ── */}
                <View
                    style={{
                        height: 120,
                        backgroundColor: theme.brandSoft,
                        borderTopLeftRadius: 28,
                        borderTopRightRadius: 4,
                        borderBottomLeftRadius: 4,
                        borderBottomRightRadius: 28,
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    {product.image ? (
                        <Image
                            source={{ uri: product.image }}
                            style={{ width: "70%", height: "70%" }}
                            resizeMode="contain"
                        />
                    ) : (
                        <Feather
                            name={
                                typeof product.icon === "string"
                                    ? (product.icon as any)
                                    : "package"
                             }
                            size={48}
                            color={theme.brand}
                        />
                    )}

                    {/* Heart / unfavourite button */}
                    <TouchableOpacity
                        onPress={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(product);
                        }}
                        style={{
                            position: "absolute",
                            top: 10,
                            right: 10,
                            backgroundColor: theme.card,
                            padding: 8,
                            borderRadius: 12,
                            shadowColor: "#000",
                            shadowOpacity: 0.1,
                            shadowRadius: 4,
                            elevation: 2,
                        }}
                    >
                        <FontAwesome name="heart" size={16} color={theme.danger} />
                    </TouchableOpacity>
                </View>

                {/* ── Info ── */}
                <View style={{ padding: 12 }}>
                    <Text
                        style={{ color: theme.ink, fontSize: 13, fontWeight: "800" }}
                        numberOfLines={1}
                    >
                        {product.name}
                    </Text>
                    <Text style={{ color: theme.muted, fontSize: 11, marginTop: 2 }}>
                        {product.unit}
                    </Text>

                    {/* Placement Info */}
                    {product.location && (
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 4,
                                marginTop: 6,
                            }}
                        >
                            <Feather name="map-pin" size={10} color={theme.muted} />
                            <Text
                                style={{
                                    fontSize: 9,
                                    color: theme.muted,
                                    fontWeight: "700",
                                }}
                            >
                                {t("product.placement")}: {product.location}
                            </Text>
                        </View>
                    )}

                    {/* Allergen Alert */}
                    {hasAllergenWarning && (
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                backgroundColor: theme.dangerSoft,
                                borderRadius: 6,
                                paddingHorizontal: 6,
                                paddingVertical: 3,
                                gap: 4,
                                marginTop: 6,
                                alignSelf: "stretch",
                            }}
                        >
                            <FontAwesome name="exclamation-triangle" size={10} color={theme.danger} />
                            <Text
                                style={{
                                    fontSize: 9,
                                    color: theme.danger,
                                    fontWeight: "800",
                                    flex: 1,
                                }}
                                numberOfLines={1}
                            >
                                {t("scanner.alert")}: {allergenResult.matchingIngredients.map(key => t(`ingredients.${key.toUpperCase()}`, { defaultValue: key })).join(", ")}
                            </Text>
                        </View>
                    )}

                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            marginTop: 10,
                        }}
                    >
                        <Text
                            style={{ color: theme.accent, fontSize: 16, fontWeight: "900" }}
                        >
                            {product.price} DA
                        </Text>

                        <TouchableOpacity
                            onPress={(e) => {
                                e.stopPropagation();
                                onAddToCart(product);
                            }}
                            style={{
                                backgroundColor: theme.brand,
                                width: 32,
                                height: 32,
                                borderRadius: 12,
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            <Feather name="plus" size={18} color="#FFF" />
                        </TouchableOpacity>
                    </View>
                </View>
            </TouchableOpacity>
        </TextureOverlay>
    );
}