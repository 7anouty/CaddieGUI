import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { CATEGORIES, Product } from "@/src/data/products";
import { checkProductAllergens } from "@/src/utils/allergens";
import { formatDA } from "@/src/utils/format";
import { C } from "@/src/theme";
import { Feather, FontAwesome, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";
import { Text, TouchableOpacity, View } from "react-native";
import { Image } from "expo-image";
import { useDeviceType } from "@/src/hooks/useDeviceType";

interface ProductCardProps {
  product: Product;
  quantity: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;

  readonly?: boolean;

  offerPricing?: {
    hasPromo: boolean;
    originalPrice?: number;
    promoPrice?: number;
  };
}



function ProductCard({
  product,
  quantity,
  onAdd,
  onIncrement,
  onDecrement,
  offerPricing,
  readonly = false,
}: ProductCardProps) {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { client, toggleFavorite } = useAuth();
  const router = useRouter();
  const { isTablet } = useDeviceType();

  const userAllergies = client?.allergies || [];
  const allergenResult = checkProductAllergens(product, userAllergies);
  const hasAllergenWarning = allergenResult.status === "warning";

  const isFavorite = client?.favoris?.some(
    (f: any) => String(f.idProduit ?? f.id) === String(product.id),
  );

  const handleToggleFav = () => {
    const catInfo = CATEGORIES.find((c) => c.id === product.category);

    toggleFavorite({
      id: product.id,
      icon: product.icon,
      name: product.name,
      price: formatDA(product.price),
      cat: catInfo?.label ?? product.category,
      catColor: theme.brand,
      catBg: theme.brandSoft,
      rating: product.rating,
      ratingCount: product.ratingCount,
    });
  };

  const iconBg = theme.brandSoft;
  const cardBg = isDark ? theme.card : theme.cardSolid;
  const borderCol = theme.border;
  const isImageIcon = typeof product.icon !== "string";

  return (
    <View
      style={{
        backgroundColor: cardBg,
        width: "100%",
        alignSelf: isTablet ? "center" : "stretch",
        borderRadius: 18,
        borderWidth: 1,
        borderColor: borderCol,
        padding: isTablet ? 18 : 14,
        shadowColor: C.black,
        shadowOpacity: isDark ? 0.25 : 0.05,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
        position: "relative",
      }}
    >
      {/* Favorite */}
      <TouchableOpacity
        onPress={handleToggleFav}
        activeOpacity={0.7}
        style={{
          position: "absolute",
          top: 10,
          left: 10,
          zIndex: 2,
          backgroundColor: theme.glass,
          padding: 6,
          borderRadius: 10,
        }}
      >
        <Ionicons
          name={isFavorite ? "heart" : "heart-outline"}
          size={18}
          color={isFavorite ? theme.danger : theme.muted}
        />
      </TouchableOpacity>

      {/* Discount badge */}
      {product.discount && (
        <View
          style={{
            position: "absolute",
            top: 10,
            right: 10,
            backgroundColor: theme.danger,
            borderRadius: 8,
            paddingHorizontal: 7,
            paddingVertical: 3,
            zIndex: 1,
          }}
        >
          <Text
            style={{
              color: C.white,
              fontSize: isTablet ? 12 : 11,
              fontWeight: "900",
            }}
          >
            -{product.discount}%
          </Text>
        </View>
      )}

      {/* Product body */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() =>
          router.push({
            pathname: "/(cart)/product/[id]",
            params: { id: product.id },
          })
        }
      >
        {/* Image */}
        <View
          style={{
            width: isTablet ? 72 : 56,
            height: isTablet ? 72 : 56,
            borderRadius: isTablet ? 20 : 16,
            backgroundColor: isImageIcon ? "transparent" : iconBg,
            alignItems: "center",
            justifyContent: "center",
            alignSelf: "center",
            marginBottom: 10,
          }}
        >
          {product.image ? (
            <Image
              source={product.image}
              style={{
                width: isTablet ? 70 : 64,
                height: isTablet ? 70 : 64,
              }}
              contentFit="contain"
              cachePolicy="memory-disk"
              transition={120}
            />
          ) : (
            <Feather name={product.icon as any} size={28} color={theme.brand} />
          )}
        </View>

        {/* Name */}
        <Text
          style={{
            color: theme.ink,
            fontSize: isTablet ? 15 : 13,
            fontWeight: "700",
            textAlign: "center",
            marginBottom: 4,
            lineHeight: 17,
          }}
          numberOfLines={2}
        >
          {product.name}
        </Text>

        {/* Unit */}
        <Text
          style={{
            color: theme.muted,
            fontSize: isTablet ? 12 : 11,
            textAlign: "center",
            marginBottom: 4,
          }}
        >
          {product.unit}
        </Text>

        {/* Rating */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            marginBottom: 8,
          }}
        >
          <View style={{ flexDirection: "row", gap: 2 }}>
            {[...Array(5)].map((_, i) => {
              const r = product.rating || 0;

              return (
                <FontAwesome
                  key={i}
                  name={
                    i < Math.floor(r)
                      ? "star"
                      : i < r
                        ? "star-half-empty"
                        : "star-o"
                  }
                  size={10}
                  color={i < r ? "#F59E0B" : theme.muted}
                />
              );
            })}
          </View>

          <Text
            style={{
              fontSize: 9,
              color: theme.muted,
              fontWeight: "700",
            }}
          >
            ({product.nombreAvis || 0})
          </Text>
        </View>

        {/* Placement Info */}
        {product.location && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              marginBottom: 6,
            }}
          >
            <Ionicons name="location-outline" size={12} color={theme.muted} />
            <Text
              style={{
                fontSize: 10,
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
              justifyContent: "center",
              backgroundColor: theme.dangerSoft,
              borderRadius: 8,
              paddingHorizontal: 8,
              paddingVertical: 4,
              gap: 4,
              marginBottom: 8,
              alignSelf: "center",
              maxWidth: "90%",
            }}
          >
            <Ionicons name="warning" size={11} color={theme.danger} />
            <Text
              style={{
                fontSize: 9,
                color: theme.danger,
                fontWeight: "800",
                textAlign: "center",
              }}
              numberOfLines={1}
            >
              {t("scanner.alert")}: {allergenResult.matchingIngredients.map(key => t(`ingredients.${key.toUpperCase()}`, { defaultValue: key })).join(", ")}
            </Text>
          </View>
        )}

        {/* Price */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            marginBottom: 10,
          }}
        >
          {offerPricing?.hasPromo ? (
            <View style={{ alignItems: "center" }}>
              <Text
                style={{
                  color: theme.muted,
                  fontSize: isTablet ? 14 : 12,
                  fontWeight: "700",
                  textDecorationLine: "line-through",
                }}
              >
                {formatDA(offerPricing.originalPrice ?? product.price)}
              </Text>

              <Text
                style={{
                  color: theme.brand,
                  fontSize: isTablet ? 18 : 15,
                  fontWeight: "900",
                }}
              >
                {formatDA(offerPricing.promoPrice ?? product.price)}
              </Text>
            </View>
          ) : (
            <Text
              style={{
                color: isDark ? theme.ink : theme.muted,
                fontSize: isTablet ? 18 : 15,
                fontWeight: "900",
              }}
            >
              {formatDA(product.price)}
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* Actions */}
      {readonly ? null : quantity === 0 ? (
        <TouchableOpacity
          onPress={onAdd}
          activeOpacity={0.8}
          style={{
            backgroundColor: theme.brand,
            borderRadius: 10,
            paddingVertical: isTablet ? 10 : 9,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Feather name="plus" size={14} color={C.white} />

          <Text
            style={{
              color: C.white,
              fontSize: isTablet ? 15 : 13,
              fontWeight: "800",
            }}
          >
            {t("cart.add")}
          </Text>
        </TouchableOpacity>
      ) : (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
          }}
        >
          <TouchableOpacity
            onPress={onDecrement}
            activeOpacity={0.7}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: theme.dangerSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="minus" size={16} color={theme.danger} />
          </TouchableOpacity>

          <View
            style={{
              minWidth: 40,
              height: 34,
              borderRadius: 10,
              backgroundColor: theme.brandSoft,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 8,
            }}
          >
            <Text
              style={{
                color: theme.brand,
                fontSize: isTablet ? 18 : 15,
                fontWeight: "900",
              }}
            >
              {quantity}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onIncrement}
            activeOpacity={0.7}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: theme.brandSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="plus" size={16} color={theme.brand} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
export default React.memo(ProductCard);
