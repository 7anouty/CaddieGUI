import { Alergene } from "@/interfaces/interfaces";
import { Composants } from "@/src/api/users";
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

const PREFERENCES: string[] = [
  "Bio",
  "Végétarien",
  "Vegan",
  "Sans gluten",
  "Sans sucre",
  "Sans lactose",
];

const allergyMap: Record<Alergene, Composants> = {
  Gluten: Composants.GLUTEN,
  Lactose: Composants.LAIT,
  Sucre: Composants.SUCRE,
  Noix: Composants.NOIX,
  Poisson: Composants.POISSON,
  Soja: Composants.AROME,
};

const preferencesMap = {
  Bio: "BIO",
  Végétarien: "VEGETARIEN",
  Vegan: "VEGAN",
  "Sans gluten": "SANS_GLUTEN",
  "Sans sucre": "SANS_SUCRE",
  "Sans lactose": "SANS_LACTOSE",
};

// ✅ Reverse map for converting backend enum strings to display names
const reversePreferencesMap = {
  BIO: "Bio",
  VEGETARIEN: "Végétarien",
  VEGAN: "Vegan",
  SANS_GLUTEN: "Sans gluten",
  SANS_SUCRE: "Sans sucre",
  SANS_LACTOSE: "Sans lactose",
} as const;

const reverseAllergyMap: Partial<Record<Composants, Alergene>> = {
  [Composants.GLUTEN]: "Gluten",
  [Composants.LAIT]: "Lactose",
  [Composants.SUCRE]: "Sucre",
  [Composants.NOIX]: "Noix",
  [Composants.POISSON]: "Poisson",
  [Composants.AROME]: "Soja",
};

export default function CartEditProfileScreen() {
  const { t } = useTranslation();
  const { client, utilisateur, updateUser } = useAuth();
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const router = useRouter();

  const [form, setForm] = useState({
    prenom: utilisateur?.prenom ?? "",
    nom: utilisateur?.nom ?? "",
    email: utilisateur?.email ?? "",
    numTelephone: utilisateur?.numTelephone ?? "",
  });
  const [selectedAllergies, setSelectedAllergies] = useState<Alergene[]>([]);
  const [selectedPreferences, setSelectedPreferences] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // ✅ Sync form with client data on mount and when client changes
  useEffect(() => {
    setForm({
      prenom: utilisateur?.prenom ?? "",
      nom: utilisateur?.nom ?? "",
      email: utilisateur?.email ?? "",
      numTelephone: utilisateur?.numTelephone ?? "",
    });

    // Convert backend allergies (Composants enums) to display names
    const mappedAllergies = (client?.allergies ?? [])
      .map((a: string) => {
        const displayName =
          reverseAllergyMap[a as keyof typeof reverseAllergyMap];
        return displayName as Alergene | undefined;
      })
      .filter((a: string): a is Alergene => Boolean(a));
    setSelectedAllergies(mappedAllergies);

    // Convert backend preferences (enums) to display names
    const mappedPreferences = (client?.preferences ?? [])
      .map((p: string) => {
        const key = p as keyof typeof reversePreferencesMap;
        return reversePreferencesMap[key];
      })
      .filter(Boolean) as string[];
    setSelectedPreferences(mappedPreferences);
  }, [client, utilisateur]);

  const screenBg = theme.screen;
  const iconBg = isDark ? "rgba(34,197,94,0.12)" : "#E6F4EF";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "#FFFFFF";
  const initiales =
    `${form.prenom?.[0] ?? ""}${form.nom?.[0] ?? ""}`.toUpperCase();

  const FIELDS: Field[] = [
    {
      key: "prenom",
      label: t("auth.firstName"),
      icone: "user",
      placeholder: t("auth.firstName"),
      autoCapitalize: "words",
    },
    {
      key: "nom",
      label: t("auth.lastName"),
      icone: "user",
      placeholder: t("auth.lastName"),
      autoCapitalize: "words",
    },
    {
      key: "email",
      label: t("auth.email"),
      icone: "mail",
      placeholder: "email@example.com",
      keyboardType: "email-address",
      autoCapitalize: "none",
    },
    {
      key: "numTelephone",
      label: t("auth.phone"),
      icone: "phone",
      placeholder: "0555123456",
      keyboardType: "phone-pad",
    },
  ];
  const normalizedSelectedPreferences = selectedPreferences
    .map((p) => preferencesMap[p as keyof typeof preferencesMap])
    .sort();

  const normalizedClientPreferences = (client?.preferences ?? []).sort();
  const hasChanges =
    form.prenom !== (client?.prenom ?? "") ||
    form.nom !== (client?.nom ?? "") ||
    form.numTelephone !== (client?.numTelephone ?? "") ||
    JSON.stringify(selectedAllergies.sort()) !==
      JSON.stringify([...(client?.allergies ?? [])].sort()) ||
    JSON.stringify(normalizedSelectedPreferences) !==
      JSON.stringify(normalizedClientPreferences);

  const toggleAllergy = (a: Alergene) => {
    setSelectedAllergies((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a],
    );
  };

  const togglePreference = (p: string) => {
    setSelectedPreferences((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  };

  const handleSave = async () => {
    const payload: any = {};

    // ✅ Only send changed fields
    if (form.prenom.trim() !== (client?.prenom ?? "")) {
      payload.prenom = form.prenom.trim();
    }

    if (form.nom.trim() !== (client?.nom ?? "")) {
      payload.nom = form.nom.trim();
    }

    if (form.numTelephone.trim() !== (client?.numTelephone ?? "")) {
      payload.numTelephone = form.numTelephone.trim();
    }

    // ✅ Allergies mapping → backend enum
    if (
      JSON.stringify(selectedAllergies.sort()) !==
      JSON.stringify([...(client?.allergies ?? [])].sort())
    ) {
      payload.allergies = selectedAllergies.map((a) => allergyMap[a]);
    }

    // ✅ Preferences mapping → backend enum (display names → enum values)
    if (
      JSON.stringify(selectedPreferences.sort()) !==
      JSON.stringify([...(client?.preferences ?? [])].sort())
    ) {
      payload.preferencesAlimentaires = selectedPreferences
        .map((p) => {
          const key = p as keyof typeof preferencesMap;
          return preferencesMap[key];
        })
        .filter(Boolean);
    }

    // 🚫 Nothing changed
    if (Object.keys(payload).length === 0) {
      return;
    }

    // ✅ Validation - validate email and phone format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^(?:\+213|0)[567]\d{8}$/; // Algerian phone: +213 or 0, then 5/6/7, then 8 digits

    if (payload.email && !emailRegex.test(payload.email)) {
      Alert.alert(t("common.error"), t("auth.invalidEmail"));
      return;
    }

    if (
      payload.numTelephone &&
      !phoneRegex.test(payload.numTelephone.replace(/\s/g, ""))
    ) {
      Alert.alert(t("common.error"), t("auth.invalidPhone"));
      return;
    }

    try {
      setSaving(true);

      await updateUser(payload);
      console.log("client preferences after save:", client?.preferences);
      if (router.canGoBack()) router.back();
      else router.replace("/(cart)");
    } catch (e) {
      Alert.alert(t("common.error"), "Update failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <View
        style={{
          width: "88%",
          height: "95%",
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: theme.screen,
        }}
      >
        <SafeAreaView
          style={{ flex: 1, backgroundColor: screenBg }}
          edges={["top", "bottom", "left", "right"]}
        >
          <Header
            title={t("profile.editInfo")}
            showBack
            hideDarkMode
            hideLanguage
          />

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                flexDirection: isTablet ? "row" : "column",
                padding: isTablet ? 24 : 16,
                gap: 24,
              }}
            >
              <View style={{ width: isTablet ? 360 : "100%", gap: 24 }}>
                <View
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 24,
                    padding: 32,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: theme.border,
                  }}
                >
                  <LinearGradient
                    colors={[C.brandDeep, C.brand]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      width: 120,
                      height: 120,
                      borderRadius: 60,
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: 16,
                    }}
                  >
                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontSize: 40,
                        fontWeight: "900",
                      }}
                    >
                      {initiales}
                    </Text>
                  </LinearGradient>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 18,
                      fontWeight: "800",
                    }}
                  >
                    {t("profile.avatarPreview")}
                  </Text>
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 14,
                      textAlign: "center",
                      marginTop: 8,
                    }}
                  >
                    {t("profile.avatarDesc")}
                  </Text>
                </View>

                <View
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 24,
                    borderWidth: 1,
                    borderColor: theme.border,
                    overflow: "hidden",
                  }}
                >
                  {FIELDS.map((field, i) => (
                    <View
                      key={field.key}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 18,
                        gap: 12,
                        borderBottomWidth: i < FIELDS.length - 1 ? 1 : 0,
                        borderBottomColor: theme.border,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <View
                          style={{
                            backgroundColor: iconBg,
                            borderRadius: 10,
                            width: 36,
                            height: 36,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Feather
                            name={field.icone}
                            size={16}
                            color={theme.brand}
                          />
                        </View>
                        <Text
                          style={{
                            color: theme.muted,
                            fontSize: 12,
                            fontWeight: "700",
                            textTransform: "uppercase",
                            letterSpacing: 1,
                          }}
                        >
                          {field.label}
                        </Text>
                      </View>
                      <TextInput
                        value={form[field.key]}
                        onChangeText={(text) =>
                          field.key !== "email" &&
                          setForm((prev) => ({ ...prev, [field.key]: text }))
                        }
                        editable={field.key !== "email"}
                        placeholder={field.placeholder}
                        placeholderTextColor={theme.muted + "80"}
                        keyboardType={field.keyboardType ?? "default"}
                        autoCapitalize={field.autoCapitalize ?? "words"}
                        style={{
                          backgroundColor:
                            field.key === "email"
                              ? theme.muted + "15"
                              : inputBg,
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor: theme.border,
                          paddingHorizontal: 16,
                          paddingVertical: 12,
                          color:
                            field.key === "email" ? theme.muted : theme.ink,
                          fontSize: 15,
                          fontWeight: "600",
                          opacity: field.key === "email" ? 0.6 : 1,
                        }}
                      />
                    </View>
                  ))}
                </View>
              </View>

              <View style={{ flex: 1, gap: 24 }}>
                <View
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 24,
                    padding: 24,
                    borderWidth: 1,
                    borderColor: theme.border,
                  }}
                >
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 20,
                      fontWeight: "900",
                      marginBottom: 20,
                    }}
                  >
                    {t("profile.allergens")}
                  </Text>

                  <View style={{ marginBottom: 24 }}>
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 13,
                        fontWeight: "800",
                        marginBottom: 16,
                      }}
                    >
                      {t("profile.allergens")}
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 10,
                      }}
                    >
                      {ALLERGIES.map((a) => {
                        const active = selectedAllergies.includes(a);
                        return (
                          <TouchableOpacity
                            key={a}
                            onPress={() => toggleAllergy(a)}
                            activeOpacity={0.7}
                            style={{
                              paddingHorizontal: 18,
                              paddingVertical: 12,
                              borderRadius: 20,
                              borderWidth: 1,
                              borderColor: active ? theme.danger : theme.border,
                              backgroundColor: active
                                ? theme.danger + "1A"
                                : theme.input,
                            }}
                          >
                            <Text
                              style={{
                                color: active ? theme.danger : theme.muted,
                                fontSize: 14,
                                fontWeight: "700",
                              }}
                            >
                              {a}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  <View>
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 13,
                        fontWeight: "800",
                        marginBottom: 16,
                      }}
                    >
                      {t("profile.preferences")}
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 10,
                      }}
                    >
                      {PREFERENCES.map((p) => {
                        const active = selectedPreferences.includes(p);
                        return (
                          <TouchableOpacity
                            key={p}
                            onPress={() => togglePreference(p)}
                            activeOpacity={0.7}
                            style={{
                              paddingHorizontal: 18,
                              paddingVertical: 12,
                              borderRadius: 20,
                              borderWidth: 1,
                              borderColor: active ? theme.brand : theme.border,
                              backgroundColor: active
                                ? "rgba(34,197,94,0.1)"
                                : theme.input,
                            }}
                          >
                            <Text
                              style={{
                                color: active ? theme.brand : theme.muted,
                                fontSize: 14,
                                fontWeight: "700",
                              }}
                            >
                              {p}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>

                <View
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 24,
                    padding: 24,
                    borderWidth: 1,
                    borderColor: theme.border,
                    flexDirection: isTablet ? "row" : "column",
                    gap: 16,
                  }}
                >
                  <TouchableOpacity
                    onPress={() =>
                      router.canGoBack()
                        ? router.back()
                        : router.replace("/(cart)")
                    }
                    activeOpacity={0.8}
                    style={{
                      flex: 1,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: theme.border,
                      backgroundColor: theme.bg,
                      paddingVertical: 18,
                      alignItems: "center",
                      flexDirection: "row",
                      justifyContent: "center",
                      gap: 10,
                    }}
                  >
                    <Feather name="x" size={18} color={theme.muted} />
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 16,
                        fontWeight: "800",
                      }}
                    >
                      {t("common.cancel")}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleSave}
                    disabled={saving || !hasChanges}
                    activeOpacity={0.85}
                    style={{
                      flex: 2,
                      borderRadius: 16,
                      overflow: "hidden",
                      opacity: !hasChanges ? 0.5 : 1,
                    }}
                  >
                    
                    <LinearGradient
                      colors={[C.brandDeep, C.brand]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        paddingVertical: 18,
                        alignItems: "center",
                        flexDirection: "row",
                        justifyContent: "center",
                        gap: 10,
                      }}
                    >
                      <Feather
                        name={saving ? "loader" : "check"}
                        size={18}
                        color="#FFFFFF"
                      />
                      <Text
                        style={{
                          color: "#FFFFFF",
                          fontSize: 16,
                          fontWeight: "900",
                          letterSpacing: 0.5,
                        }}
                      >
                        {saving ? t("common.loading") : t("common.save")}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </View>
  );
}
