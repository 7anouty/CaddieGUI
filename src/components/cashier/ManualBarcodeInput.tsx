import { productsApi } from "@/src/api/products";
import { useTheme } from "@/src/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface ManualBarcodeInputProps {
  /** Called when a product is successfully resolved from the barcode. */
  onProductFound: (product: {
    id: string;
    name: string;
    price: number;
  }) => void;
  /** Quantity multiplier coming from the parent (x1, x2, x3 …). */
  multiplier?: number;
  /** Reset multiplier back to 1 after a successful add. */
  onMultiplierReset?: () => void;
}

export default function ManualBarcodeInput({
  onProductFound,
  multiplier = 1,
  onMultiplierReset,
}: ManualBarcodeInputProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();

  const [barcodeInput, setBarcodeInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);

  const POS = {
    surface: theme.card,
    surfaceElevated: theme.surfaceElevated,
    border: theme.border,
    textMain: theme.ink,
    textMuted: theme.muted,
    brand: theme.brand,
    danger: theme.danger,
    success: "#059669",
  };

  const handleSubmit = async () => {
    const code = barcodeInput.trim();
    if (!code || isLoading) return;

    setIsLoading(true);
    try {
      const res = await productsApi.getByBarcode(code);
      const raw = res?.data ?? res;

      if (!raw?.idProduit) {
        throw new Error("not_found");
      }

      const product = {
        id: String(raw.idProduit),
        name: raw.nomProduit,
        price: Number(raw.prixP),
      };

      onProductFound(product);
      onMultiplierReset?.();

      // Brief "added" feedback, then clear + re-focus
      setLastAdded(product.name);
      setBarcodeInput("");
      setTimeout(() => {
        setLastAdded(null);
        inputRef.current?.focus();
      }, 1800);
    } catch {
      Alert.alert(
        t("cashier.productNotFound"),
        t("cashier.productNotFoundDesc", { code }),
      );
      setBarcodeInput("");
      inputRef.current?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      {/* Section label */}
      <Text
        style={{
          color: POS.textMuted,
          fontSize: 11,
          fontWeight: "800",
          letterSpacing: 1,
        }}
      >
        {t("cashier.articleId")}
      </Text>

      {/* Input row */}
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        {/* Barcode icon pill */}
        <View
          style={{
            width: 50,
            height: 50,
            borderRadius: 14,
            backgroundColor: POS.surfaceElevated,
            borderWidth: 1,
            borderColor: POS.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="hash" size={20} color={POS.textMuted} />
        </View>

        <TextInput
          ref={inputRef}
          value={barcodeInput}
          onChangeText={setBarcodeInput}
          placeholder={t("cashier.manualScan")}
          placeholderTextColor={POS.textMuted + "80"}
          onSubmitEditing={handleSubmit}
          returnKeyType="done"
          keyboardType="default"
          autoCorrect={false}
          autoCapitalize="none"
          editable={!isLoading}
          style={{
            flex: 1,
            height: 50,
            backgroundColor: POS.surfaceElevated,
            borderRadius: 14,
            paddingHorizontal: 16,
            color: POS.textMain,
            fontWeight: "700",
            fontSize: 15,
            borderWidth: 1,
            borderColor: barcodeInput.length > 0 ? POS.brand : POS.border,
          }}
        />

        {/* Submit button */}
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!barcodeInput.trim() || isLoading}
          activeOpacity={0.8}
          style={{
            width: 50,
            height: 50,
            borderRadius: 14,
            backgroundColor:
              barcodeInput.trim() && !isLoading ? POS.brand : POS.textMuted + "40",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <Feather name="plus" size={22} color="#FFF" />
          )}
        </TouchableOpacity>
      </View>

      {/* Multiplier hint */}
      {multiplier > 1 && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 4,
          }}
        >
          <Feather name="info" size={12} color={POS.brand} />
          <Text style={{ color: POS.brand, fontSize: 12, fontWeight: "700" }}>
            Ajoutera x{multiplier} unités
          </Text>
        </View>
      )}

      {/* Success feedback */}
      {lastAdded && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: POS.success + "15",
            borderRadius: 12,
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderWidth: 1,
            borderColor: POS.success + "40",
          }}
        >
          <Feather name="check-circle" size={16} color={POS.success} />
          <Text
            style={{ color: POS.success, fontWeight: "800", fontSize: 13, flex: 1 }}
            numberOfLines={1}
          >
            {lastAdded} ajouté ×{multiplier}
          </Text>
        </View>
      )}
    </View>
  );
}
