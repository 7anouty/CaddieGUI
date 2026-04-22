import { useTheme } from "@/src/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Platform, Text, TouchableOpacity, View } from "react-native";
import DarkModeSwitch from "./DarkModeSwitch";
import LanguageSwitcher from "./LanguageSwitcher";

const Header = ({ title, showBack }: { title: string; showBack?: boolean }) => {
  const { theme, isDark } = useTheme();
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

      <Text
        style={{
          flex: 1,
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

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <LanguageSwitcher />
        <DarkModeSwitch position="relative" />
      </View>
    </View>
  );
};

export default Header;
