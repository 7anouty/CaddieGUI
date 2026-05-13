import { ChatMessage, ChatSession, chatApi } from "@/src/api/chat";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const SUGGESTIONS = [
    "Quels produits sont sans gluten ?",
    "Suggère-moi une recette avec des tomates",
    "Quelles sont les offres du moment ?",
];

export default function ChatScreen() {
    const { theme, isDark } = useTheme();
    const { isAuthenticated } = useAuth();

    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [activeSessionId, setActiveSessionId] = useState<string | undefined>();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [sending, setSending] = useState(false);
    const [showSidebar, setShowSidebar] = useState(false);
    const flatListRef = useRef<FlatList>(null);

    const loadSessions = useCallback(async () => {
        if (!isAuthenticated) return;
        try {
            const res = await chatApi.listSessions() as any;
            const data: ChatSession[] = res?.data ?? res ?? [];
            setSessions(data);
            if (data.length > 0 && !activeSessionId) {
                const latest = data[0];
                setActiveSessionId(latest.id);
                const msgs = await chatApi.getSessionMessages(latest.id) as any;
                setMessages(msgs?.data ?? msgs ?? []);
            }
        } catch { }
    }, [isAuthenticated, activeSessionId]);

    useEffect(() => { loadSessions(); }, []);

    const handleSend = async () => {
        const text = input.trim();
        if (!text || sending) return;

        const tmpId = "tmp-" + Date.now();
        const userMsg: ChatMessage = {
            id: tmpId,
            sessionId: activeSessionId ?? "",
            role: "user",
            content: text,
            createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, userMsg]);
        setInput("");
        setSending(true);

        try {
            const res = await chatApi.send({ message: text, sessionId: activeSessionId }) as any;
            const reply = res?.data ?? res;
            const assistantMsg: ChatMessage = {
                id: "ai-" + Date.now(),
                sessionId: reply.sessionId,
                role: "assistant",
                content: reply.reply,
                createdAt: new Date().toISOString(),
            };

            if (!activeSessionId) {
                setActiveSessionId(reply.sessionId);
                chatApi.listSessions().then((r: any) => setSessions(r?.data ?? r ?? [])).catch(() => { });
            }

            setMessages((prev) =>
                prev.map((m) => (m.id === tmpId ? { ...m, sessionId: reply.sessionId } : m)).concat(assistantMsg)
            );
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        } catch (err: any) {
            Alert.alert("Erreur", err?.response?.data?.message ?? "Impossible d'envoyer le message.");
            setMessages((prev) => prev.filter((m) => m.id !== tmpId));
        } finally {
            setSending(false);
        }
    };

    const openSession = async (session: ChatSession) => {
        setShowSidebar(false);
        if (session.id === activeSessionId) return;
        setActiveSessionId(session.id);
        setMessages([]);
        try {
            const res = await chatApi.getSessionMessages(session.id) as any;
            setMessages(res?.data ?? res ?? []);
        } catch {
            Alert.alert("Erreur", "Impossible de charger la conversation.");
        }
    };

    const deleteSession = (sessionId: string) => {
        Alert.alert("Supprimer", "Supprimer cette conversation ?", [
            { text: "Annuler", style: "cancel" },
            {
                text: "Supprimer",
                style: "destructive",
                onPress: async () => {
                    try {
                        await chatApi.deleteSession(sessionId);
                        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
                        if (sessionId === activeSessionId) {
                            setActiveSessionId(undefined);
                            setMessages([]);
                        }
                    } catch {
                        Alert.alert("Erreur", "Suppression échouée.");
                    }
                },
            },
        ]);
    };

    const startNew = () => {
        setActiveSessionId(undefined);
        setMessages([]);
        setShowSidebar(false);
    };

    const renderMessage = ({ item }: { item: ChatMessage }) => {
        const isUser = item.role === "user";
        return (
            <View style={{ flexDirection: isUser ? "row-reverse" : "row", alignItems: "flex-end", marginBottom: 12, paddingHorizontal: 16, gap: 8 }}>
                {!isUser && (
                    <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Feather name="cpu" size={14} color={theme.brand} />
                    </View>
                )}
                <View style={{
                    maxWidth: "75%",
                    backgroundColor: isUser ? theme.brand : theme.card,
                    borderRadius: 18,
                    borderBottomRightRadius: isUser ? 4 : 18,
                    borderBottomLeftRadius: isUser ? 18 : 4,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderWidth: isUser ? 0 : 1,
                    borderColor: theme.border,
                }}>
                    <Text style={{ color: isUser ? "#FFF" : theme.ink, fontSize: 15, fontWeight: "600", lineHeight: 22 }}>
                        {item.content}
                    </Text>
                    <Text style={{ color: isUser ? "rgba(255,255,255,0.6)" : theme.muted, fontSize: 10, fontWeight: "600", marginTop: 4, textAlign: isUser ? "right" : "left" }}>
                        {new Date(item.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.screen }} edges={["top", "bottom"]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

            {/* Sidebar */}
            {showSidebar && (
                <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, flexDirection: "row" }}>
                    <View style={{ width: "75%", backgroundColor: theme.card, borderRightWidth: 1, borderRightColor: theme.border, paddingTop: Platform.OS === "ios" ? 50 : 20 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, marginBottom: 16 }}>
                            <Text style={{ flex: 1, color: theme.ink, fontSize: 18, fontWeight: "900" }}>Conversations</Text>
                            <TouchableOpacity onPress={startNew} style={{ backgroundColor: theme.brand, borderRadius: 10, padding: 8 }}>
                                <Feather name="plus" size={18} color="#FFF" />
                            </TouchableOpacity>
                        </View>
                        {sessions.length === 0 ? (
                            <Text style={{ color: theme.muted, textAlign: "center", marginTop: 32, fontSize: 14 }}>Aucune conversation</Text>
                        ) : (
                            <FlatList
                                data={sessions}
                                keyExtractor={(s) => s.id}
                                renderItem={({ item: s }) => (
                                    <TouchableOpacity
                                        onPress={() => openSession(s)}
                                        style={{ paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.border, backgroundColor: s.id === activeSessionId ? theme.brandSoft : "transparent", flexDirection: "row", alignItems: "center" }}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }} numberOfLines={1}>{s.title || "Nouvelle conversation"}</Text>
                                            <Text style={{ color: theme.muted, fontSize: 11, marginTop: 2 }}>{new Date(s.updatedAt).toLocaleDateString("fr-FR")}</Text>
                                        </View>
                                        <TouchableOpacity onPress={() => deleteSession(s.id)} style={{ padding: 8 }}>
                                            <Feather name="trash-2" size={14} color="#EF4444" />
                                        </TouchableOpacity>
                                    </TouchableOpacity>
                                )}
                            />
                        )}
                    </View>
                    <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }} onPress={() => setShowSidebar(false)} activeOpacity={1} />
                </View>
            )}

            {/* Header */}
            <LinearGradient
                colors={[C.brandDeep, C.brand]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 12 }}
            >
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}>
                    <Feather name="cpu" size={18} color="#FFF" />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={{ color: "#FFF", fontSize: 16, fontWeight: "900" }}>Assistant 7anouty</Text>
                    <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 11, fontWeight: "600" }}>Conseils, recettes & produits</Text>
                </View>
                <TouchableOpacity onPress={startNew} style={{ padding: 6 }}>
                    <Feather name="edit" size={20} color="rgba(255,255,255,0.8)" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowSidebar(true)} style={{ padding: 6 }}>
                    <Feather name="menu" size={20} color="rgba(255,255,255,0.8)" />
                </TouchableOpacity>
            </LinearGradient>

            {/* Messages / Empty state */}
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={0}>
                {messages.length === 0 ? (
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 }}>
                        <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center" }}>
                            <Feather name="message-circle" size={32} color={theme.brand} />
                        </View>
                        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: "900", textAlign: "center" }}>Comment puis-je vous aider ?</Text>
                        <Text style={{ color: theme.muted, fontSize: 14, textAlign: "center", lineHeight: 20 }}>
                            Posez des questions sur les produits, recettes, allergènes ou les offres du moment.
                        </Text>
                        <View style={{ width: "100%", gap: 10, marginTop: 8 }}>
                            {SUGGESTIONS.map((q) => (
                                <TouchableOpacity
                                    key={q}
                                    onPress={() => setInput(q)}
                                    style={{ backgroundColor: theme.brandSoft, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 14, borderWidth: 1, borderColor: theme.brand + "30" }}
                                >
                                    <Text style={{ color: theme.brand, fontSize: 14, fontWeight: "700" }}>{q}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                ) : (
                    <FlatList
                        ref={flatListRef}
                        data={messages}
                        keyExtractor={(m) => m.id}
                        renderItem={renderMessage}
                        contentContainerStyle={{ paddingVertical: 16, paddingBottom: 20 }}
                        showsVerticalScrollIndicator={false}
                        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
                    />
                )}

                {/* Input bar */}
                <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 12, paddingBottom: Platform.OS === "ios" ? 120 : 104, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.card, gap: 10 }}>
                    <TextInput
                        value={input}
                        onChangeText={setInput}
                        placeholder="Votre message..."
                        placeholderTextColor={theme.muted + "80"}
                        multiline
                        maxLength={1000}
                        style={{ flex: 1, backgroundColor: theme.screen, borderRadius: 20, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 16, paddingVertical: 12, color: theme.ink, fontSize: 15, fontWeight: "600", maxHeight: 120 }}
                    />
                    <TouchableOpacity
                        onPress={handleSend}
                        disabled={!input.trim() || sending}
                        style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: input.trim() ? theme.brand : theme.border, alignItems: "center", justifyContent: "center" }}
                    >
                        {sending ? <ActivityIndicator size="small" color="#FFF" /> : <Feather name="send" size={20} color="#FFF" />}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}