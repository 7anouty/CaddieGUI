import { Alergene, PreferenceAlimentaire } from "@/interfaces/interfaces";
import Header from "@/src/components/Header";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

type Field = {
  key: "prenom" | "nom" | "email" | "numTelephone";
  label: string;
  icone: React.ComponentProps<typeof Feather>["name"];
  placeholder: string;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "words";
};

const ALLERGIES: Alergene[] = [
  "Gluten",
  "Lactose",
  "Sucre",
  "Noix",
  "Soja",
  "Poisson",
];

const PREFERENCES: PreferenceAlimentaire[] = [
  "Bio",
  "Végétarien",
  "Vegan",
  "Sans colorant",
  "Sans arôme",
];

const allergyMap: Record<string, string> = {
  Gluten: "GLUTEN",
  Lactose: "LACTOSE",
  Sucre: "SUCRE",
  Noix: "NOIX",
  Soja: "SOJA",
  Poisson: "POISSON",
};

const preferencesMap: Record<string, string> = {
  Bio: "BIO",
  Végétarien: "VEGETARIEN",
  Vegan: "VEGAN",
  "Sans colorant": "SANS_COLORANT",
  "Sans arôme": "SANS_AROME",
};

const normalizeKey = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .toUpperCase();

const ALLERGY_LABELS: Record<string, Alergene> = {
  GLUTEN: "Gluten",
  LAIT: "Lactose",
  LACTOSE: "Lactose",
  SUCRE: "Sucre",
  NOIX: "Noix",
  SOJA: "Soja",
  POISSON: "Poisson",
};

const PREFERENCE_LABELS: Record<string, PreferenceAlimentaire> = {
  BIO: "Bio",
  VEGETARIEN: "Végétarien",
  VEGAN: "Vegan",
  SANS_COLORANT: "Sans colorant",
  SANS_AROME: "Sans arôme",
};

const normalizeAllergy = (value: string): Alergene | undefined =>
  ALLERGY_LABELS[normalizeKey(value)];

const normalizePreference = (value: string): PreferenceAlimentaire | undefined =>
  PREFERENCE_LABELS[normalizeKey(value)];

const normalizeSelections = <T extends string>(
  values: unknown,
  normalizeValue: (value: string) => T | undefined,
): T[] => {
  if (!Array.isArray(values)) return [];
  return Array.from(
    new Set(
      values
        .map((value) => (typeof value === "string" ? normalizeValue(value) : undefined))
        .filter((value): value is T => Boolean(value)),
    ),
  );
};

export default function EditProfileScreen() {
  const { t } = useTranslation();
  const { client, utilisateur, updateUser } = useAuth();
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const router = useRouter();

  const initialAllergies = normalizeSelections(client?.allergies, normalizeAllergy);
  const initialPreferences = normalizeSelections(
    client?.preferences ?? client?.preferencesAlimentaires,
    normalizePreference,
  );

  const [form, setForm] = useState({
    prenom: utilisateur?.prenom ?? "",
    nom: utilisateur?.nom ?? "",
    email: utilisateur?.email ?? "",
    numTelephone: utilisateur?.numTelephone ?? "",
  });
  const [selectedAllergies, setSelectedAllergies] = useState<Alergene[]>(initialAllergies);
  const [selectedPreferences, setSelectedPreferences] = useState<PreferenceAlimentaire[]>(initialPreferences);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      prenom: utilisateur?.prenom ?? "",
      nom: utilisateur?.nom ?? "",
      email: utilisateur?.email ?? "",
      numTelephone: utilisateur?.numTelephone ?? "",
    });
    setSelectedAllergies(normalizeSelections(client?.allergies, normalizeAllergy));
    setSelectedPreferences(
      normalizeSelections(
        client?.preferences ?? client?.preferencesAlimentaires,
        normalizePreference,
      ),
    );
  }, [client, utilisateur]);

  const screenBg = theme.screen;
  const iconBg = isDark ? "rgba(34,197,94,0.12)" : "#E6F4EF";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "#FFFFFF";
  const initiales = `${form.prenom?.[0] ?? ""}${form.nom?.[0] ?? ""}`.toUpperCase();

  const FIELDS: Field[] = [
    { key: "prenom", label: t("auth.firstName"), icone: "user", placeholder: t("auth.firstName"), autoCapitalize: "words" },
    { key: "nom", label: t("auth.lastName"), icone: "user", placeholder: t("auth.lastName"), autoCapitalize: "words" },
    { key: "email", label: t("auth.email"), icone: "mail", placeholder: "email@example.com", keyboardType: "email-address", autoCapitalize: "none" },
    { key: "numTelephone", label: t("auth.phone"), icone: "phone", placeholder: "0555123456", keyboardType: "phone-pad" },
  ];

  const hasChanges =
    form.prenom !== (client?.prenom ?? "") ||
    form.nom !== (client?.nom ?? "") ||
    form.numTelephone !== (client?.numTelephone ?? "") ||
    JSON.stringify([...selectedAllergies].sort()) !== JSON.stringify([...initialAllergies].sort()) ||
    JSON.stringify([...selectedPreferences].sort()) !== JSON.stringify([...initialPreferences].sort());

  const toggleAllergy = (a: Alergene) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedAllergies((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a],
    );
  };

  const togglePreference = (p: PreferenceAlimentaire) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedPreferences((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  };

  const handleSave = async () => {
    const payload: any = {};
    if (form.prenom.trim() !== (client?.prenom ?? "")) payload.prenom = form.prenom.trim();
    if (form.nom.trim() !== (client?.nom ?? "")) payload.nom = form.nom.trim();
    if (form.numTelephone.trim() !== (client?.numTelephone ?? "")) payload.numTelephone = form.numTelephone.trim();

    if (JSON.stringify([...selectedAllergies].sort()) !== JSON.stringify([...initialAllergies].sort())) {
      payload.allergies = selectedAllergies.map((a) => allergyMap[a]);
    }
    if (JSON.stringify([...selectedPreferences].sort()) !== JSON.stringify([...initialPreferences].sort())) {
      payload.preferencesAlimentaires = selectedPreferences.map((p) => preferencesMap[p]);
    }

    if (Object.keys(payload).length === 0) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^(?:\+213|0)[567]\d{8}$/;

    if (payload.email && !emailRegex.test(payload.email)) {
      Alert.alert(t("common.error"), t("auth.invalidEmail"));
      return;
    }
    if (payload.numTelephone && !phoneRegex.test(payload.numTelephone.replace(/\s/g, ""))) {
      Alert.alert(t("common.error"), t("auth.invalidPhone"));
      return;
    }

    try {
      setSaving(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await updateUser(payload);
      if (router.canGoBack()) router.back();
      else router.replace("/(cart)");
    } catch (e) {
      Alert.alert(t("common.error"), "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const renderContent = () => (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexDirection: isTablet ? "row" : "column", padding: isTablet ? 32 : 20, gap: 24, paddingBottom: 100 }}>
        <View style={{ width: isTablet ? 400 : "100%", gap: 24 }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 32, padding: 40, alignItems: "center", borderWidth: 1, borderColor: theme.border, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 }}>
            <LinearGradient colors={[C.brandDeep, C.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 140, height: 140, borderRadius: 70, alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
              <Text style={{ color: "#FFFFFF", fontSize: 48, fontWeight: "900" }}>{initiales}</Text>
            </LinearGradient>
            <Text style={{ color: theme.ink, fontSize: 20, fontWeight: "800" }}>{t("profile.avatarPreview")}</Text>
            <Text style={{ color: theme.muted, fontSize: 14, textAlign: "center", marginTop: 8 }}>{t("profile.avatarDesc")}</Text>
          </View>

          <View style={{ backgroundColor: theme.card, borderRadius: 32, borderWidth: 1, borderColor: theme.border, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 }}>
            {FIELDS.map((field, i) => (
              <View key={field.key} style={{ paddingHorizontal: 24, paddingVertical: 20, gap: 12, borderBottomWidth: i < FIELDS.length - 1 ? 1 : 0, borderBottomColor: theme.border }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ backgroundColor: iconBg, borderRadius: 12, width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
                    <Feather name={field.icone} size={18} color={theme.brand} />
                  </View>
                  <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1 }}>{field.label}</Text>
                </View>
                <TextInput
                  value={form[field.key]}
                  onChangeText={(text) => field.key !== "email" && setForm((prev) => ({ ...prev, [field.key]: text }))}
                  editable={field.key !== "email"}
                  placeholder={field.placeholder}
                  placeholderTextColor={theme.muted + "80"}
                  keyboardType={field.keyboardType ?? "default"}
                  autoCapitalize={field.autoCapitalize ?? "words"}
                  style={{ backgroundColor: field.key === "email" ? theme.muted + "15" : inputBg, borderRadius: 16, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 20, paddingVertical: 14, color: field.key === "email" ? theme.muted : theme.ink, fontSize: 16, fontWeight: "600", opacity: field.key === "email" ? 0.6 : 1 }}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={{ flex: 1, gap: 24 }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 32, padding: 32, borderWidth: 1, borderColor: theme.border, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 }}>
            <Text style={{ color: theme.ink, fontSize: 24, fontWeight: "900", marginBottom: 24 }}>{t("profile.allergens")}</Text>
            <View style={{ marginBottom: 32 }}>
              <Text style={{ color: theme.muted, fontSize: 14, fontWeight: "800", marginBottom: 16 }}>{t("profile.allergens")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                {ALLERGIES.map((a) => {
                  const active = selectedAllergies.includes(a);
                  return (
                    <TouchableOpacity key={a} onPress={() => toggleAllergy(a)} activeOpacity={0.7} style={{ paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, borderWidth: 1, borderColor: active ? theme.danger : theme.border, backgroundColor: active ? theme.danger + "1A" : theme.input }}>
                      <Text style={{ color: active ? theme.danger : theme.muted, fontSize: 14, fontWeight: "700" }}>{a}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View>
              <Text style={{ color: theme.muted, fontSize: 14, fontWeight: "800", marginBottom: 16 }}>{t("profile.preferences")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                {PREFERENCES.map((p) => {
                  const active = selectedPreferences.includes(p);
                  return (
                    <TouchableOpacity key={p} onPress={() => togglePreference(p)} activeOpacity={0.7} style={{ paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, borderWidth: 1, borderColor: active ? theme.brand : theme.border, backgroundColor: active ? "rgba(34,197,94,0.1)" : theme.input }}>
                      <Text style={{ color: active ? theme.brand : theme.muted, fontSize: 14, fontWeight: "700" }}>{p}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={{ backgroundColor: theme.card, borderRadius: 32, padding: 32, borderWidth: 1, borderColor: theme.border, flexDirection: isTablet ? "row" : "column", gap: 20, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 }}>
            <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace("/(cart)")} activeOpacity={0.8} style={{ flex: 1, borderRadius: 20, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg, paddingVertical: 20, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 12 }}>
              <Feather name="x" size={20} color={theme.muted} />
              <Text style={{ color: theme.muted, fontSize: 18, fontWeight: "800" }}>{t("common.cancel")}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleSave} disabled={saving || !hasChanges} activeOpacity={0.85} style={{ flex: 2, borderRadius: 20, overflow: "hidden", opacity: !hasChanges ? 0.5 : 1 }}>
              <LinearGradient colors={[C.brandDeep, C.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingVertical: 20, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 12 }}>
                <Feather name={saving ? "loader" : "check"} size={20} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "900" }}>{saving ? t("common.loading") : t("common.save")}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  if (isTablet) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.screen }}>
        <Header title={t("profile.editInfo")} showBack hideDarkMode hideLanguage />
        {renderContent()}
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: screenBg }} edges={["top", "bottom", "left", "right"]}>
      <Header title={t("profile.editInfo")} showBack hideDarkMode hideLanguage />
      {renderContent()}
    </SafeAreaView>
  );
}
