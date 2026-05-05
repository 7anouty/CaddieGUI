import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { formatDA } from "@/src/utils/format";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Platform, Text, TouchableOpacity, View } from "react-native";
import DarkModeSwitch from "./DarkModeSwitch";
import LanguageSwitcher from "./LanguageSwitcher";

const Header = ({
  title,
  showBack,
  hideDarkMode,
  hideLanguage,
}: {
  title: string;
  showBack?: boolean;
  hideDarkMode?: boolean;
  hideLanguage?: boolean;
}) => {
  const { theme, isDark } = useTheme();
  const { walletBalance, isAuthenticated } = useAuth();
  const router = useRouter();

  return (
    <View
      style={{
        paddingTop: Platform.OS === "ios" ? 10 : 20,
        paddingBottom: 14,
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: isDark ? theme.cardSolid : theme.brand,
        borderBottomWidth: 1,
        borderBottomColor: theme.border,
        zIndex: 100,
      }}
    >
      {showBack ? (
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: theme.surfaceElevated,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: theme.border,
            marginRight: 10,
          }}
        >
          <Feather name="chevron-left" size={22} color={theme.brand} />
        </TouchableOpacity>
      ) : (
        <View style={{ width: 10 }} />
      )}

      <View
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}
      >
        <Text
          style={{
            color: isDark ? theme.ink : "white",
            fontSize: 15,
            fontWeight: "900",
            letterSpacing: 1.2,
            textTransform: "uppercase",
          }}
          numberOfLines={1}
        >
          {title}
        </Text>

        {isAuthenticated && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push("/(tabs)/profil?tab=wallet" as any)}
            style={{
              backgroundColor: "rgba(255,255,255,0.15)",
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Text style={{ color: "white", fontSize: 13, fontWeight: "800" }}>
              {formatDA(walletBalance)}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {!hideLanguage && <LanguageSwitcher />}
        {!hideDarkMode && <DarkModeSwitch position="relative" />}
      </View>
    </View>
  );
};

export default Header;
