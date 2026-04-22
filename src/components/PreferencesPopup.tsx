import { Alergene, PreferenceAlimentaire } from '@/interfaces/interfaces';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { useDeviceType } from '@/src/hooks/useDeviceType';
import { C } from '@/src/theme';
import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Dimensions, Modal, ScrollView, Text, TouchableOpacity, View } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ALLERGIES: Alergene[] = ['Gluten', 'Lactose', 'Sucre', 'Noix', 'Soja', 'Poisson'];
const PREFERENCES: PreferenceAlimentaire[] = ['Bio', 'Vegetarien', 'Vegan', 'Sans Colorant', 'Sans Arome'];

export default function PreferencesPopup() {
  const { user, updatePreferences } = useAuth();
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const [visible, setVisible] = useState(false);
  const [selectedAllergies, setSelectedAllergies] = useState<Alergene[]>([]);
  const [selectedPreferences, setSelectedPreferences] = useState<PreferenceAlimentaire[]>([]);
  useEffect(() => {
    if (!user) {
      setVisible(false);
      return;
    }
    const status = user.preferencesStatus;
    if (!status || status === 'wait') {
      setVisible(true);
    } else if (isTablet && status === 'skip-phone') {
      setVisible(true);
    } else {
      setVisible(false);
    }
  }, [user, isTablet]);

  const toggleAllergy = (a: Alergene) => {
    setSelectedAllergies(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);
  };

  const togglePreference = (p: PreferenceAlimentaire) => {
    setSelectedPreferences(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  };

  const handleSkip = async () => {
    await updatePreferences(isTablet ? 'skip-cart' : 'skip-phone');
    setVisible(false);
  };

  const handleContinue = async () => {
    await updatePreferences('done', selectedAllergies, selectedPreferences);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible={visible}>
      <BlurView intensity={isDark ? 80 : 40} tint={isDark ? 'dark' : 'light'} style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <View style={{
          width: isTablet ? Math.min(SCREEN_WIDTH * 0.7, 800) : '90%',
          maxHeight: isTablet ? 600 : Dimensions.get('window').height * 0.85,
          backgroundColor: theme.card,
          borderRadius: 32,
          borderWidth: 1,
          borderColor: theme.border,
          shadowColor: C.black,
          shadowOffset: { width: 0, height: 20 },
          shadowOpacity: isDark ? 0.4 : 0.15,
          shadowRadius: 30,
          elevation: 15,
          overflow: 'hidden'
        }}>
          <View style={{ padding: isTablet ? 40 : 24, borderBottomWidth: 1, borderBottomColor: theme.border, alignItems: 'center' }}>
            <LinearGradient
              colors={[C.brandDeep, theme.brand]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={{ padding: 16, borderRadius: 24, marginBottom: 20 }}
            >
              <Feather name="settings" size={isTablet ? 36 : 28} color={C.white} />
            </LinearGradient>
            <Text style={{ color: theme.ink, fontSize: isTablet ? 32 : 24, fontWeight: '900', textAlign: 'center', marginBottom: 12, letterSpacing: -0.5 }}>
              Personnalisez votre expérience
            </Text>
            <Text style={{ color: theme.muted, fontSize: isTablet ? 16 : 14, textAlign: 'center', lineHeight: 22, maxWidth: 500 }}>
              Sélectionnez vos allergies et préférences pour que nous puissions adapter nos recommandations de produits à vos besoins.
            </Text>
          </View>

          <ScrollView style={{ paddingHorizontal: isTablet ? 40 : 24, paddingVertical: 20 }} showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: isTablet ? 40 : 0 }}>
              <View style={{ flex: 1, marginBottom: isTablet ? 0 : 32 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <View style={{ backgroundColor: theme.danger + '1A', padding: 8, borderRadius: 10 }}>
                    <Feather name="alert-triangle" size={18} color={theme.danger} />
                  </View>
                  <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '800' }}>Allergies</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  {ALLERGIES.map(a => {
                    const active = selectedAllergies.includes(a);
                    return (
                      <TouchableOpacity
                        key={a}
                        onPress={() => toggleAllergy(a)}
                        activeOpacity={0.7}
                        style={{
                          paddingHorizontal: 20, paddingVertical: 12,
                          borderRadius: 20,
                          borderWidth: 1.5,
                          borderColor: active ? theme.danger : theme.border,
                          backgroundColor: active ? theme.danger + '1A' : theme.input,
                        }}
                      >
                        <Text style={{ color: active ? theme.danger : theme.muted, fontSize: 14, fontWeight: '700' }}>
                          {a}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View style={{ flex: 1, marginBottom: isTablet ? 0 : 32 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <View style={{ backgroundColor: theme.accent + '1A', padding: 8, borderRadius: 10 }}>
                    <Feather name="heart" size={18} color={theme.brand} />
                  </View>
                  <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '800' }}>Préférences</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  {PREFERENCES.map(p => {
                    const active = selectedPreferences.includes(p);
                    return (
                      <TouchableOpacity
                        key={p}
                        onPress={() => togglePreference(p)}
                        activeOpacity={0.7}
                        style={{
                          paddingHorizontal: 20, paddingVertical: 12,
                          borderRadius: 20,
                          borderWidth: 1.5,
                          borderColor: active ? theme.brand : theme.border,
                          backgroundColor: active ? theme.brandSoft : theme.input,
                        }}
                      >
                        <Text style={{ color: active ? theme.brand : theme.muted, fontSize: 14, fontWeight: '700' }}>
                          {p}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          </ScrollView>
          <View style={{ padding: isTablet ? 40 : 24, borderTopWidth: 1, borderTopColor: theme.border, flexDirection: isTablet ? 'row' : 'column', gap: 16 }}>
            {!isTablet && (
              <TouchableOpacity
                onPress={handleContinue}
                activeOpacity={0.8}
                style={{
                  borderRadius: 16,
                  overflow: 'hidden',
                }}
              >
                <LinearGradient
                  colors={[C.brandDeep, theme.brand]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={{ paddingVertical: 18, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: 1.5 }}>
                    CONTINUER
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={handleSkip}
              activeOpacity={0.7}
              style={{
                flex: isTablet ? 1 : 0,
                paddingVertical: 16,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: theme.bg,
              }}
            >
              <Text style={{ color: theme.muted, fontSize: 15, fontWeight: '700' }}>
                Ignorer pour le moment
              </Text>
            </TouchableOpacity>

            {isTablet && (
              <TouchableOpacity
                onPress={handleContinue}
                activeOpacity={0.8}
                style={{
                  flex: 2,
                  borderRadius: 16,
                  overflow: 'hidden',
                }}
              >
                <LinearGradient
                  colors={[C.brandDeep, theme.brand]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={{ paddingVertical: 18, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: 1.5 }}>
                    CONTINUER
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {!isTablet && (
              <View style={{ height: 0 }} /> // Spacer for phone if needed
            )}
          </View>

        </View>
      </BlurView>
    </Modal>
  );
}
