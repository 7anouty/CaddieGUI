import DarkModeSwitch from "@/src/components/DarkModeSwitch";
import { useTheme } from "@/src/context/ThemeContext";
import { useAuth } from "@/src/context/AuthContext";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { useTranslation } from "react-i18next";
import { Text, TouchableOpacity, View } from "react-native";

interface CartHeaderProps {
  itemCount: number;
  total: number;
  onSearchPress: () => void;
  onProfilePress: () => void;
  onScanPress?: () => void;
}

export default function CartHeader({
  itemCount,
  total,
  onSearchPress,
  onProfilePress,
  onScanPress,
}: CartHeaderProps) {
  const { t, i18n } = useTranslation();
  const { theme, isDark } = useTheme();
  const { walletBalance } = useAuth();

  const toggleLanguage = () => {
    const langs = ["fr", "en", "ar"];
    const currentLangToken = (i18n.language || "fr").substring(0, 2).toLowerCase();
    const currentIdx = langs.indexOf(currentLangToken) >= 0 ? langs.indexOf(currentLangToken) : 0;
    const nextLang = langs[(currentIdx + 1) % langs.length];
    i18n.changeLanguage(nextLang);
  };

  return (
    <View
      style={{
        height: 64,
        backgroundColor: isDark ? theme.card : "#059669",
        borderBottomWidth: 1,
        borderBottomColor: isDark ? "#1F2937" : "#047857",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 20,
        shadowColor: "#000",
        shadowOpacity: isDark ? 0.3 : 0.06,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minWidth: 160,
        }}
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: isDark ? "#059669" : "white",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather
            name="shopping-cart"
            size={18}
            color={isDark ? "white" : theme.brand}
          />
        </View>
        <View>
          <Text
            style={{
              color: "white",
              fontSize: 16,
              fontWeight: "900",
              letterSpacing: 2.5,
            }}
          >
            7ANOUTY
          </Text>
        </View>
      </View>

      <TouchableOpacity
        onPress={onSearchPress}
        activeOpacity={0.7}
        style={{
          flex: 1,
          marginHorizontal: 24,
          height: 42,
          backgroundColor: isDark ? "#1F2937" : "#047857",
          borderRadius: 12,
          borderWidth: 1,
          borderColor: isDark ? "#374151" : "#065F46",
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 14,
          gap: 10,
        }}
      >
        <Feather
          name="search"
          size={16}
          color={isDark ? "#9CA3AF" : "#D1FAE5"}
        />
        <Text
          style={{
            color: isDark ? "#9CA3AF" : "#D1FAE5",
            fontSize: 14,
            fontWeight: "500",
          }}
        >
          {t("cart.searchPlaceholder")}
        </Text>
      </TouchableOpacity>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          minWidth: 200,
          justifyContent: "flex-end",
        }}
      >
        {onScanPress && (
          <TouchableOpacity onPress={onScanPress} activeOpacity={0.7}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: isDark ? "#374151" : "#047857",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="maximize" size={18} color="white" />
            </View>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={toggleLanguage} activeOpacity={0.7}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: isDark ? "#374151" : "#047857",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "white", fontSize: 13, fontWeight: "800" }}>
              {(i18n.language || "FR").substring(0, 2).toUpperCase()}
            </Text>
          </View>
        </TouchableOpacity>
        <DarkModeSwitch position="relative" />
        <TouchableOpacity onPress={onProfilePress} activeOpacity={0.7}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: isDark ? "#374151" : "#047857",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="user" size={22} color="white" />
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onProfilePress}
          activeOpacity={0.7}
          style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
        >
          <View style={{ alignItems: "flex-end" }}>
            <Text
              style={{
                color: isDark ? "#9CA3AF" : "#D1FAE5",
                fontSize: 10,
                fontWeight: "600",
              }}
            >
              SOLDE WALLET
            </Text>
            <Text style={{ color: "white", fontSize: 15, fontWeight: "900" }}>
              {walletBalance.toLocaleString("fr-FR")} DA
            </Text>
          </View>
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: "rgba(255,255,255,0.2)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="plus" size={14} color="white" />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}
