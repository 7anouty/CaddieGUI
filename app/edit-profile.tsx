import { Alergene, PreferenceAlimentaire } from '@/interfaces/interfaces';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { C } from '@/src/theme';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Field = {
  key: 'prenom' | 'nom' | 'email' | 'numTelephone';
  label: string;
  icone: React.ComponentProps<typeof Feather>['name'];
  placeholder: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'words';
};

const FIELDS: Field[] = [
  { key: 'prenom', label: 'PrÃ©nom', icone: 'user', placeholder: 'Votre prÃ©nom', autoCapitalize: 'words' },
  { key: 'nom', label: 'Nom', icone: 'user', placeholder: 'Votre nom', autoCapitalize: 'words' },
  { key: 'email', label: 'Email', icone: 'mail', placeholder: 'votre@email.com', keyboardType: 'email-address', autoCapitalize: 'none' },
  { key: 'numTelephone', label: 'TÃ©lÃ©phone', icone: 'phone', placeholder: '0555123456', keyboardType: 'phone-pad' },
];

const ALLERGIES: Alergene[] = ['Gluten', 'Lactose', 'Sucre', 'Noix', 'Soja', 'Poisson'];
const PREFERENCES: PreferenceAlimentaire[] = ['Bio', 'V\u00e9g\u00e9tarien', 'Sans colorant', 'Sans ar\u00f4me', 'Vegan'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^0[567][0-9]{8}$/;

const normalizeKey = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .toUpperCase();

const ALLERGY_LABELS: Record<string, Alergene> = {
  GLUTEN: 'Gluten',
  LAIT: 'Lactose',
  LACTOSE: 'Lactose',
  SUCRE: 'Sucre',
  NOIX: 'Noix',
  SOJA: 'Soja',
  POISSON: 'Poisson',
};

const PREFERENCE_LABELS: Record<string, PreferenceAlimentaire> = {
  BIO: 'Bio',
  VEGAN: 'Vegan',
  VEGETARIEN: 'V\u00e9g\u00e9tarien',
  SANS_COLORANT: 'Sans colorant',
  SANS_AROME: 'Sans ar\u00f4me',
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
        .map((value) => typeof value === 'string' ? normalizeValue(value) : undefined)
        .filter((value): value is T => Boolean(value)),
    ),
  );
};

export default function EditProfileScreen() {
  const { client, updateUser, updatePreferences } = useAuth();
  const { theme } = useTheme();
  const router = useRouter();

  const initialAllergies = normalizeSelections(client?.allergies, normalizeAllergy);
  const initialPreferences = normalizeSelections(
    client?.preferences ?? client?.preferencesAlimentaires,
    normalizePreference,
  );

  const [form, setForm] = useState({
    prenom: client?.prenom ?? '',
    nom: client?.nom ?? '',
    email: client?.email ?? '',
    numTelephone: client?.numTelephone ?? '',
  });
  const [selectedAllergies, setSelectedAllergies] = useState<Alergene[]>(initialAllergies);
  const [selectedPreferences, setSelectedPreferences] = useState<PreferenceAlimentaire[]>(initialPreferences);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      prenom: client?.prenom ?? '',
      nom: client?.nom ?? '',
      email: client?.email ?? '',
      numTelephone: client?.numTelephone ?? '',
    });
    setSelectedAllergies(normalizeSelections(client?.allergies, normalizeAllergy));
    setSelectedPreferences(
      normalizeSelections(
        client?.preferences ?? client?.preferencesAlimentaires,
        normalizePreference,
      ),
    );
  }, [client]);

  const screenBg = theme.screen;
  const iconBg = theme.brandSoft;
  const inputBg = theme.input;
  const initiales = `${form.prenom?.[0] ?? ''}${form.nom?.[0] ?? ''}`.toUpperCase();

  const hasChanges =
    form.prenom !== (client?.prenom ?? '') ||
    form.nom !== (client?.nom ?? '') ||
    form.email !== (client?.email ?? '') ||
    form.numTelephone !== (client?.numTelephone ?? '') ||
    JSON.stringify([...selectedAllergies].sort()) !== JSON.stringify([...initialAllergies].sort()) ||
    JSON.stringify([...selectedPreferences].sort()) !== JSON.stringify([...initialPreferences].sort());

  const toggleAllergy = (a: Alergene) => {
    setSelectedAllergies((prev) => prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]);
  };

  const togglePreference = (p: PreferenceAlimentaire) => {
    setSelectedPreferences((prev) => prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]);
  };

  const handleSave = async () => {
    const trimmed = {
      prenom: form.prenom.trim(),
      nom: form.nom.trim(),
      email: form.email.trim(),
      numTelephone: form.numTelephone.trim(),
    };

    if (!trimmed.prenom || !trimmed.nom || !trimmed.email || !trimmed.numTelephone) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs.');
      return;
    }
    if (!EMAIL_RE.test(trimmed.email)) {
      Alert.alert('Erreur', 'Veuillez entrer une adresse email valide.');
      return;
    }
    if (!PHONE_RE.test(trimmed.numTelephone)) {
      Alert.alert('Erreur', 'NumÃ©ro de tÃ©lÃ©phone invalide (format algÃ©rien requis).');
      return;
    }

    setSaving(true);
    const result = await updateUser(trimmed);
    const prefResult = await updatePreferences(
      client?.preferencesStatus ?? 'done',
      selectedAllergies,
      selectedPreferences,
    );
    setSaving(false);

    if (result.error || prefResult.error) {
      Alert.alert('Erreur', result.error || prefResult.error || 'Erreur lors de la sauvegarde');
      return;
    }

    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: screenBg }} edges={['top']}>
      <View
        style={{
          paddingTop: Platform.OS === 'ios' ? 4 : 18,
          paddingBottom: 13,
          paddingHorizontal: 20,
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: theme.card,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
        }}
      >
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: iconBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Feather name="arrow-left" size={18} color={theme.brand} />
        </TouchableOpacity>
        <Text
          style={{
            flex: 1,
            textAlign: 'center',
            color: theme.ink,
            fontSize: 16,
            fontWeight: '800',
            letterSpacing: 2,
            textTransform: 'uppercase',
            marginRight: 36,
          }}
        >
          Modifier Profil
        </Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 16 }}
        >
          <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 4 }}>
            <LinearGradient
              colors={[C.brandDeep, C.brand]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 72,
                height: 72,
                borderRadius: 36,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 6,
              }}
            >
              <Text style={{ color: C.white, fontSize: 24, fontWeight: '900', letterSpacing: 1 }}>
                {initiales || '??'}
              </Text>
            </LinearGradient>
            <Text style={{ color: theme.muted, fontSize: 12 }}>
              AperÃ§u des initiales
            </Text>
          </View>

          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: theme.border,
              overflow: 'hidden',
            }}
          >
            {FIELDS.map((field, i) => (
              <View
                key={field.key}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  gap: 8,
                  borderBottomWidth: i < FIELDS.length - 1 ? 1 : 0,
                  borderBottomColor: theme.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View
                    style={{
                      backgroundColor: iconBg,
                      borderRadius: 8,
                      width: 30,
                      height: 30,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Feather name={field.icone} size={13} color={theme.brand} />
                  </View>
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 10,
                      letterSpacing: 0.6,
                      textTransform: 'uppercase',
                      fontWeight: '700',
                    }}
                  >
                    {field.label}
                  </Text>
                </View>
                <TextInput
                  value={form[field.key]}
                  onChangeText={(text) => setForm((prev) => ({ ...prev, [field.key]: text }))}
                  placeholder={field.placeholder}
                  placeholderTextColor={theme.muted + '80'}
                  keyboardType={field.keyboardType ?? 'default'}
                  autoCapitalize={field.autoCapitalize ?? 'words'}
                  style={{
                    backgroundColor: inputBg,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: theme.border,
                    paddingHorizontal: 14,
                    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
                    color: theme.ink,
                    fontSize: 14,
                    fontWeight: '600',
                  }}
                />
              </View>
            ))}
          </View>

          <View style={{ gap: 20, marginTop: 8 }}>
            <View>
              <Text style={{ color: theme.ink, fontSize: 13, fontWeight: '800', marginBottom: 10, alignSelf: 'flex-start' }}>ALLERGIES</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {ALLERGIES.map((a) => {
                  const active = selectedAllergies.includes(a);
                  return (
                    <TouchableOpacity
                      key={a}
                      onPress={() => toggleAllergy(a)}
                      activeOpacity={0.7}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: active ? theme.danger : theme.border,
                        backgroundColor: active ? theme.dangerSoft : theme.input,
                      }}
                    >
                      <Text style={{ color: active ? theme.danger : theme.muted, fontSize: 12, fontWeight: '600' }}>
                        {a}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View>
              <Text style={{ color: theme.ink, fontSize: 13, fontWeight: '800', marginBottom: 10, alignSelf: 'flex-start' }}>PRÃ‰FÃ‰RENCES</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {PREFERENCES.map((p) => {
                  const active = selectedPreferences.includes(p);
                  return (
                    <TouchableOpacity
                      key={p}
                      onPress={() => togglePreference(p)}
                      activeOpacity={0.7}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: active ? theme.brand : theme.border,
                        backgroundColor: active ? theme.brandSoft : theme.input,
                      }}
                    >
                      <Text style={{ color: active ? theme.brand : theme.muted, fontSize: 12, fontWeight: '600' }}>
                        {p}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving || !hasChanges}
            activeOpacity={0.85}
            style={{
              marginTop: 4,
              borderRadius: 14,
              overflow: 'hidden',
              opacity: !hasChanges ? 0.45 : 1,
            }}
          >
            <LinearGradient
              colors={[C.brandDeep, C.brand]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                paddingVertical: 15,
                alignItems: 'center',
                flexDirection: 'row',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Feather name={saving ? 'loader' : 'check'} size={16} color={C.white} />
              <Text style={{ color: C.white, fontSize: 14, fontWeight: '800', letterSpacing: 0.5 }}>
                {saving ? 'Enregistrementâ€¦' : 'Enregistrer les modifications'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
            activeOpacity={0.8}
            style={{
              borderRadius: 14,
              borderWidth: 1,
              borderColor: theme.border,
              backgroundColor: iconBg,
              paddingVertical: 13,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Feather name="x" size={15} color={theme.muted} />
            <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '700' }}>
              Annuler
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
