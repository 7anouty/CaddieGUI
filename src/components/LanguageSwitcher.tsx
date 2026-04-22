import { useTheme } from "@/src/context/ThemeContext";
import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";

const LANGS = [
  { code: "fr", label: "FR" },
  { code: "en", label: "EN" },
  { code: "ar", label: "AR" },
] as const;

export default function LanguageSwitcher() {
  const { isDark } = useTheme();
  const { i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const currentLang = i18n.language || "fr";
  const currentLabel = LANGS.find((l) => l.code === currentLang)?.label ?? "FR";

  // Always use high-contrast colors since this sits on green/dark headers
  const pillBg = isDark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.9)";
  const pillBorder = isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)";
  const textColor = isDark ? "#FFFFFF" : "#1a1a1a";
  const mutedColor = isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.4)";

  const switchLang = (code: string) => {
    i18n.changeLanguage(code);
    setExpanded(false);
  };

  if (!expanded) {
    return (
      <TouchableOpacity
        onPress={() => setExpanded(true)}
        style={{
          backgroundColor: pillBg,
          borderRadius: 20,
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderWidth: 1,
          borderColor: pillBorder,
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
        }}
        activeOpacity={0.7}
      >
        <Text style={{ fontSize: 12, fontWeight: "800", color: textColor }}>
          {currentLabel}
        </Text>
        <Text style={{ fontSize: 9, color: mutedColor }}>▼</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View
      style={{
        backgroundColor: pillBg,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: pillBorder,
        flexDirection: "row",
        overflow: "hidden",
      }}
    >
      {LANGS.map((lang) => (
        <TouchableOpacity
          key={lang.code}
          onPress={() => switchLang(lang.code)}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            backgroundColor:
              currentLang === lang.code ? "#059669" : "transparent",
          }}
          activeOpacity={0.7}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: "800",
              color: currentLang === lang.code ? "#FFFFFF" : textColor,
            }}
          >
            {lang.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
