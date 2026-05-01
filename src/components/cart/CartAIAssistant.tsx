import { chatApi } from "@/src/api/chat";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { useAuth } from "@/src/context/AuthContext";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const scrollRef = useRef<ScrollView>(null);

  const fabScale = useSharedValue(1);
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: 1500 }),
        withTiming(1, { duration: 1500 }),
      ),
      -1,
      true,
    );
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage = {
      id: Date.now().toString(),
      role: "user",
      content: input,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const res = await chatApi.send({
        message: userMessage.content,
        sessionId,
      });

      setSessionId(res.sessionId);

      const aiMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: res.reply,
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (err: any) {
      console.log("FULL ERROR:", err);
      console.log("RESPONSE:", err?.response?.data);

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: "Error contacting AI",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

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
      {isOpen && (
        <Animated.View
          entering={isTablet ? SlideInRight : SlideInUp}
          exiting={isTablet ? SlideOutRight : FadeOut}
          style={[
            styles.panelContainer,
            isTablet ? styles.panelTablet : styles.panelMobile,
            { width: panelWidth, backgroundColor: theme.glassDeep },
          ]}
        >
          <BlurView
            intensity={Platform.OS === "ios" ? 40 : 100}
            tint={isDark ? "dark" : "light"}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.panelHeader}>
            <View style={styles.headerTitleRow}>
              <View
                style={[
                  styles.aiIconContainer,
                  { backgroundColor: theme.brand },
                ]}
              >
                <Feather name="zap" size={18} color="white" />
              </View>
              <View>
                <Text style={[styles.headerTitle, { color: theme.ink }]}>
                  {t("cart.aiTitle")}
                </Text>
                <Text style={[styles.headerSubtitle, { color: theme.brand }]}>
                  {t("cart.aiSubtitle")}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={toggleAssistant}>
              <Feather name="x" size={24} color={theme.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView ref={scrollRef} style={styles.chatArea}>
            <View style={styles.chatContent}>
              {messages.length === 0 && (
                <View
                  style={[
                    styles.messageBubble,
                    {
                      alignSelf: "flex-start",
                      backgroundColor: isDark
                        ? "rgba(255,255,255,0.05)"
                        : "rgba(0,0,0,0.05)",
                    },
                  ]}
                >
                  <Text style={{ color: theme.ink }}>
                    {t("cart.aiGreeting")}
                  </Text>
                </View>
              )}

              {messages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.messageBubble,
                    msg.role === "user"
                      ? { alignSelf: "flex-end", backgroundColor: theme.brand }
                      : {
                          alignSelf: "flex-start",
                          backgroundColor: isDark
                            ? "rgba(255,255,255,0.05)"
                            : "rgba(0,0,0,0.05)",
                        },
                  ]}
                >
                  <Text
                    style={{
                      color: msg.role === "user" ? "white" : theme.ink,
                    }}
                  >
                    {msg.content}
                  </Text>
                </View>
              ))}

              {loading && (
                <Text style={{ color: theme.muted, marginTop: 10 }}>
                  {t("common.loading")}...
                </Text>
              )}
            </View>
          </ScrollView>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View
              style={[styles.inputContainer, { borderTopColor: theme.border }]}
            >
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder={t("cart.aiPlaceholder")}
                placeholderTextColor={theme.muted}
                style={[
                  styles.input,
                  { color: theme.ink, backgroundColor: theme.surfaceElevated },
                ]}
              />
              <TouchableOpacity
                onPress={handleSend}
                style={[styles.sendButton, { backgroundColor: theme.brand }]}
              >
                <Feather name="send" size={18} color="white" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Animated.View>
      )}

      <View
        style={[
          styles.fabWrapper,
          isTablet ? styles.fabTablet : styles.fabMobile,
        ]}
      >
        <Animated.View
          style={[
            styles.pulseCircle,
            { backgroundColor: theme.brand },
            animatedPulseStyle,
          ]}
        />
        <TouchableOpacity onPress={toggleAssistant}>
          <Animated.View
            style={[
              styles.fab,
              { backgroundColor: theme.brand },
              animatedFabStyle,
            ]}
          >
            <Feather
              name={isOpen ? "chevron-down" : "zap"}
              size={24}
              color="white"
            />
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
    alignItems: "center",
    justifyContent: "center",
  },
  fabMobile: {
    bottom: 100,
    right: 20,
  },
  fabTablet: {
    bottom: 180,
    right: 18,
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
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
  },
  panelMobile: {
    bottom: 170,
    alignSelf: "center",
    height: SCREEN_HEIGHT * 0.5,
  },
  panelTablet: {
    bottom: 240,
    right: 40,
    height: SCREEN_HEIGHT * 0.6,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  aiIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: "600",
  },
  chatArea: {
    flex: 1,
  },
  chatContent: {
    padding: 20,
  },
  messageBubble: {
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
    maxWidth: "80%",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 20,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
});
