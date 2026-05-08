import { usersApi } from "@/src/api/users";
import { useTheme } from "@/src/context/ThemeContext";
import { UserCtx } from "@/src/context/UserContext";
import { C } from "@/src/theme";
import { ALL_COMPOSANTS, getComposantLabel } from "@/src/utils/allergens";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Icons for each composant
const COMPOSANT_ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  EAU: "droplet",
  SUCRE: "disc",
  AROME: "wind",
  COLORANT: "feather",
};

export default function AllergenSettingsScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const userCtx = useContext(UserCtx);
  const router = useRouter();

  const currentAllergies = (userCtx?.client?.allergies ?? []).map((a) =>
    String(a),
  );
  const [selected, setSelected] = useState<string[]>(currentAllergies);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const toggleComposant = (composant: string) => {
    setSelected((prev) =>
      prev.includes(composant)
        ? prev.filter((c) => c !== composant)
        : [...prev, composant],
    );
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await usersApi.updateAllergies(selected as import("@/src/api/users").Composants[]);
      // Update local context
      if (userCtx?.updatePreferences) {
        await userCtx.updatePreferences("done", selected as any);
      }
      setSaved(true);
    } catch {
      // Error toast handled by API interceptor
    } finally {
      setSaving(false);
    }
  };

  const hasChanges =
    JSON.stringify([...selected].sort()) !==
    JSON.stringify([...currentAllergies].sort());

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.screen }]}
      edges={["top", "bottom"]}
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: theme.mutedSubtle }]}
        >
          <Feather name="arrow-left" size={20} color={theme.ink} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.ink }]}>
          {t("profile.allergens")}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Info card */}
        <View
          style={[
            styles.infoCard,
            {
              backgroundColor: isDark ? "rgba(5, 150, 105, 0.1)" : "#F0FDF4",
              borderColor: isDark ? "rgba(5, 150, 105, 0.2)" : "#BBF7D0",
            },
          ]}
        >
          <Feather name="shield" size={20} color={theme.brand} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.infoTitle, { color: theme.ink }]}>
              Protection allergenes
            </Text>
            <Text style={[styles.infoText, { color: theme.muted }]}>
              Selectionnez les ingredients auxquels vous etes sensible. Vous
              serez alerte lors du scan si un produit en contient.
            </Text>
          </View>
        </View>

        {/* Composants list */}
        <Text style={[styles.sectionTitle, { color: theme.ink }]}>
          Ingredients (Composants)
        </Text>

        <View style={styles.chipGrid}>
          {ALL_COMPOSANTS.map((composant) => {
            const isSelected = selected.includes(composant);
            const icon = COMPOSANT_ICONS[composant] ?? "circle";
            return (
              <TouchableOpacity
                key={composant}
                onPress={() => toggleComposant(composant)}
                activeOpacity={0.7}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? "rgba(239, 68, 68, 0.15)"
                        : "#FEF2F2"
                      : theme.card,
                    borderColor: isSelected ? C.danger : theme.border,
                    borderWidth: isSelected ? 2 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.chipIcon,
                    {
                      backgroundColor: isSelected
                        ? C.dangerSoft
                        : theme.brandSoft,
                    },
                  ]}
                >
                  <Feather
                    name={icon}
                    size={20}
                    color={isSelected ? C.danger : theme.brand}
                  />
                </View>
                <Text
                  style={[
                    styles.chipLabel,
                    { color: isSelected ? C.danger : theme.ink },
                  ]}
                >
                  {getComposantLabel(composant)}
                </Text>
                {isSelected && (
                  <Feather name="check-circle" size={18} color={C.danger} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Selected summary */}
        {selected.length > 0 && (
          <View
            style={[
              styles.summaryCard,
              { backgroundColor: theme.dangerSoft, borderColor: C.danger },
            ]}
          >
            <Feather name="alert-triangle" size={16} color={C.danger} />
            <Text style={[styles.summaryText, { color: C.danger }]}>
              {selected.length} ingredient{selected.length > 1 ? "s" : ""}{" "}
              surveille{selected.length > 1 ? "s" : ""} :{" "}
              {selected.map(getComposantLabel).join(", ")}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Save button */}
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <TouchableOpacity
          onPress={handleSave}
          disabled={saving || (!hasChanges && !saved)}
          activeOpacity={0.8}
          style={[
            styles.saveBtn,
            {
              backgroundColor: saved
                ? theme.brand
                : hasChanges
                  ? theme.brand
                  : theme.mutedSubtle,
              opacity: saving || (!hasChanges && !saved) ? 0.6 : 1,
            },
          ]}
        >
          {saving ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : saved ? (
            <>
              <Feather name="check" size={18} color={C.white} />
              <Text style={styles.saveBtnText}>Enregistre !</Text>
            </>
          ) : (
            <>
              <Feather
                name="save"
                size={18}
                color={hasChanges ? C.white : theme.muted}
              />
              <Text
                style={[
                  styles.saveBtnText,
                  { color: hasChanges ? C.white : theme.muted },
                ]}
              >
                Enregistrer
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "900",
  },
  content: {
    flex: 1,
    padding: 20,
  },
  infoCard: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 24,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 4,
  },
  infoText: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 14,
  },
  chipGrid: {
    gap: 10,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
  },
  chipIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  chipLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 20,
  },
  summaryText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});