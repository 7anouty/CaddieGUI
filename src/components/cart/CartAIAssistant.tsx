import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  SlideInRight,
  SlideInUp,
  SlideOutRight,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function CartAIAssistant() {
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const [isOpen, setIsOpen] = useState(false);

  // Animation values
  const fabScale = useSharedValue(1);
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    // Pulse animation for the FAB
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: 1500 }),
        withTiming(1, { duration: 1500 })
      ),
      -1,
      true
    );
  }, []);

  const toggleAssistant = () => {
    setIsOpen(!isOpen);
    fabScale.value = withSpring(isOpen ? 1 : 0.8);
  };

  const animatedFabStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
  }));

  const animatedPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: withTiming(isOpen ? 0 : 0.4),
  }));



  const panelWidth = isTablet ? 400 : SCREEN_WIDTH * 0.9;

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Assistant Panel Overlay */}
      {isOpen && (
        <Animated.View
          entering={isTablet ? SlideInRight : SlideInUp}
          exiting={isTablet ? SlideOutRight : FadeOut}
          style={[
            styles.panelContainer,
            isTablet ? styles.panelTablet : styles.panelMobile,
            { width: panelWidth, backgroundColor: theme.glassDeep }
          ]}
        >
          <BlurView intensity={Platform.OS === 'ios' ? 40 : 100} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />

          <View style={styles.panelHeader}>
            <View style={styles.headerTitleRow}>
              <View style={[styles.aiIconContainer, { backgroundColor: theme.brand }]}>
                <Feather name={"sparkles" as any} size={18} color="white" />
              </View>
              <View>
                <Text style={[styles.headerTitle, { color: theme.ink }]}>L'Assistant Caddie</Text>
                <Text style={[styles.headerSubtitle, { color: theme.brand }]}>En ligne • Prêt à vous aider</Text>
              </View>
            </View>
            <TouchableOpacity onPress={toggleAssistant} style={styles.closeButton}>
              <Feather name="x" size={24} color={theme.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.chatArea} contentContainerStyle={styles.chatContent}>
            <Animated.View entering={FadeIn.delay(200)} style={[styles.messageBubble, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }]}>
              <Text style={[styles.messageText, { color: theme.ink }]}>
                Bonjour ! Je suis votre assistant personnel. Je peux analyser votre panier, vous suggérer des recettes ou vérifier les allergènes.
              </Text>
              <Text style={[styles.messageTime, { color: theme.muted }]}>Maintenant</Text>
            </Animated.View>

          </ScrollView>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={20}>
            <View style={[styles.inputContainer, { borderTopColor: theme.border }]}>
              <TextInput
                placeholder="Posez-moi une question..."
                placeholderTextColor={theme.muted}
                style={[styles.input, { color: theme.ink, backgroundColor: theme.surfaceElevated }]}
              />
              <TouchableOpacity style={[styles.sendButton, { backgroundColor: theme.brand }]}>
                <Feather name="send" size={18} color="white" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Animated.View>
      )}

      {/* Floating Action Button */}
      <View style={[styles.fabWrapper, isTablet ? styles.fabTablet : styles.fabMobile]}>
        <Animated.View style={[styles.pulseCircle, { backgroundColor: theme.brand }, animatedPulseStyle]} />
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={toggleAssistant}
        >
          <Animated.View style={[styles.fab, { backgroundColor: theme.brand }, animatedFabStyle]}>
            <Feather name={(isOpen ? "chevron-down" : "sparkles") as any} size={24} color="white" />
          </Animated.View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
  fabWrapper: {
    position: "absolute",
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabMobile: {
    bottom: 100,
    right: 20,
  },
  fabTablet: {
    bottom: 40,
    right: 40,
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  pulseCircle: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  panelContainer: {
    position: "absolute",
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  panelMobile: {
    bottom: 170,
    alignSelf: 'center',
    height: SCREEN_HEIGHT * 0.5,
  },
  panelTablet: {
    bottom: 110,
    right: 40,
    height: SCREEN_HEIGHT * 0.6,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aiIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
  },
  chatArea: {
    flex: 1,
  },
  chatContent: {
    padding: 20,
  },
  messageBubble: {
    padding: 16,
    borderRadius: 18,
    borderTopLeftRadius: 4,
    marginBottom: 24,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  messageTime: {
    fontSize: 10,
    marginTop: 8,
    textAlign: 'right',
  },
  suggestionsTitleRow: {
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  suggestionsTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  suggestionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  suggestionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  input: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 20,
    fontSize: 14,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  }
});
