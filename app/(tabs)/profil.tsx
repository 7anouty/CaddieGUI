import Header from "@/src/components/Header";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { C } from "@/src/theme";
import { Feather, FontAwesome, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
    Circle,
    Defs,
    Stop,
    Svg,
    LinearGradient as SvgGradient,
    Line as SvgLine,
} from "react-native-svg";

type Tab = "infos" | "points" | "paiement" | "wallet";

type EntreePoints = {
    icone: React.ComponentProps<typeof Feather>["name"];
    libelle: string;
    date: string;
    pts: number;
};

const HISTORIQUE_POINTS: EntreePoints[] = [
    {
        icone: "shopping-cart",
        libelle: "Courses du 14 Fév",
        date: "14 Fév 2025",
        pts: +342,
    },
    {
        icone: "shopping-cart",
        libelle: "Courses du 08 Fév",
        date: "08 Fév 2025",
        pts: +189,
    },
    {
        icone: "gift",
        libelle: "Bon de réduction utilisé",
        date: "02 Fév 2025",
        pts: -500,
    },
    {
        icone: "shopping-cart",
        libelle: "Courses du 22 Jan",
        date: "22 Jan 2025",
        pts: +210,
    },
    {
        icone: "star",
        libelle: "Bonus anniversaire",
        date: "15 Jan 2025",
        pts: +100,
    },
];

const RING_SIZE = 180;
const STROKE = 14;
const RADIUS = (RING_SIZE - STROKE) / 2;

export default function ProfilScreen() {
    const { t } = useTranslation();
    const {
        client,
        signOut,
        addPoints,
        updateCartePaiement,
        points: displayPoints,
        walletBalance,
        topUpWallet,
    } = useAuth();
    const { theme, isDark } = useTheme();
    const router = useRouter();
    const [tab, setTab] = useState<Tab>("infos");
    const params = useLocalSearchParams<{ tab?: string }>();

    useEffect(() => {
        if (params.tab === "points") {
            setTab("points");
        } else if (params.tab === "wallet") {
            setTab("wallet");
        }
    }, [params.tab]);
    const initiales =
        `${client?.prenom?.[0] ?? ""}${client?.nom?.[0] ?? ""}`.toUpperCase();
    const screenBg = theme.screen;

    // Constants for Points Circle
    const MAX_RING_PTS = 5000;
    const thresholds = [2000, 4000, 5000];
    const RING_SIZE = 180;
    const STROKE = 14;
    const RADIUS = (RING_SIZE - STROKE) / 2;
    const CENTER = RING_SIZE / 2;
    const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

    const nextTier = thresholds.find((t) => displayPoints < t) || 5000;
    const progressRatio = Math.min(displayPoints / MAX_RING_PTS, 1);
    const strokeDashoffset = CIRCUMFERENCE * (1 - progressRatio);
    const manquants = Math.max(nextTier - displayPoints, 0);

    const getMarkerCoords = (pts: number) => {
        const angle = (pts / MAX_RING_PTS) * 360 - 90;
        const rad = (angle * Math.PI) / 180;
        const R_IN = RADIUS - 7;
        const R_OUT = RADIUS + 7;
        return {
            x1: CENTER + R_IN * Math.cos(rad),
            y1: CENTER + R_IN * Math.sin(rad),
            x2: CENTER + R_OUT * Math.cos(rad),
            y2: CENTER + R_OUT * Math.sin(rad),
        };
    };

    const l2000 = getMarkerCoords(2000);
    const l4000 = getMarkerCoords(4000);
    const l5000 = getMarkerCoords(5000);

    // ── Payment Form State ──
    const [payModalVisible, setPayModalVisible] = useState(false);
    const [cardNumber, setCardNumber] = useState("");
    const [cardExpiry, setCardExpiry] = useState("");
    const [cardCvv, setCardCvv] = useState("");
 
     // ── Wallet State ──
     const [walletModalVisible, setWalletModalVisible] = useState(false);
     const [topUpAmount, setTopUpAmount] = useState("");

    const formatCardNumber = (text: string) => {
        const cleaned = text.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
        const groups = cleaned.match(/.{1,4}/g);
        return groups ? groups.join(" ").slice(0, 19) : cleaned;
    };

    const formatExpiry = (text: string) => {
        const cleaned = text.replace(/[^0-9]/gi, "");
        if (cleaned.length >= 3) {
            return `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}`;
        }
        return cleaned.slice(0, 5);
    };

    const getCardBrand = (number: string): string => {
        const clean = number.replace(/\s+/g, "");
        if (clean.startsWith("4")) return "Visa";
        if (clean.startsWith("5")) return "Mastercard";
        if (clean.startsWith("9")) return "CIB";
        return "Inconnu";
    };

    const handleSaveCard = async () => {
        const cleanNum = cardNumber.replace(/\s+/g, "");
        if (cleanNum.length < 16) {
            Alert.alert("Erreur", "Numéro de carte invalide");
            return;
        }
        if (cardExpiry.length < 5) {
            Alert.alert("Erreur", "Date d'expiration invalide");
            return;
        }

        const [month, year] = cardExpiry.split("/");
        await updateCartePaiement({
            lastFour: cleanNum.slice(-4),
            brand: getCardBrand(cleanNum),
            expiryMonth: month,
            expiryYear: year,
        });

        setPayModalVisible(false);
        setCardNumber("");
        setCardExpiry("");
        setCardCvv("");
        Alert.alert("Succès", "Méthode de paiement enregistrée");
    };

    const handleRemoveCard = () => {
        Alert.alert(
            "Supprimer",
            "Voulez-vous supprimer cette méthode de paiement ?",
            [
                { text: "Annuler", style: "cancel" },
                {
                    text: "Supprimer",
                    style: "destructive",
                    onPress: () => updateCartePaiement(null),
                },
            ],
        );
    };

    const RatingStars = ({ rating, size = 12, onRate, theme }: any) => (
        <View style={{ flexDirection: "row", gap: 2 }}>
            {[...Array(5)].map((_, i) => (
                <TouchableOpacity
                    key={i}
                    onPress={() => onRate?.(i + 1)}
                    disabled={!onRate}
                >
                    <FontAwesome
                        name={
                            i < Math.floor(rating)
                                ? "star"
                                : i < rating
                                    ? "star-half-empty"
                                    : "star-o"
                        }
                        size={size}
                        color={i < rating ? "#F59E0B" : theme.muted}
                    />
                </TouchableOpacity>
            ))}
        </View>
    );

    const handleSignOut = () =>
        Alert.alert("Déconnexion", "Voulez-vous vous déconnecter ?", [
            { text: "Annuler", style: "cancel" },
            {
                text: "Déconnecter",
                style: "destructive",
                onPress: async () => {
                    try {
                        await signOut();
                        router.replace("/(auth)/login" as any);
                    } catch (err) {
                        // eslint-disable-next-line no-console
                        console.error("signOut error:", err);
                        Alert.alert("Erreur", "Impossible de se déconnecter.");
                    }
                },
            },
        ]);

    const TABS: {
        id: Tab;
        label: string;
        icone: React.ComponentProps<typeof Feather>["name"];
    }[] = [
            { id: "infos", label: "Infos", icone: "user" },
            { id: "points", label: "Points", icone: "star" },
            { id: "paiement", label: "Paiement", icone: "credit-card" },
            { id: "wallet", label: "Wallet", icone: "wallet" },
        ];

    const createdAt = client?.createdAt ? new Date(client.createdAt) : null;
    const infoRows: {
        icone: React.ComponentProps<typeof Feather>["name"];
        label: string;
        valeur: string | undefined;
    }[] = [
            {
                icone: "user",
                label: t("profile.fullName"),
                valeur: `${client?.prenom ?? ""} ${client?.nom ?? ""}`.trim() || "—",
            },
            { icone: "at-sign", label: t("profile.username"), valeur: client?.username },
            { icone: "phone", label: t("profile.phone"), valeur: client?.numTelephone },
            { icone: "mail", label: t("profile.email"), valeur: client?.email },
            {
                icone: "calendar",
                label: t("profile.memberSince"),
                valeur: createdAt?.toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                }),
            },
        ];

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: screenBg }}
            edges={["top"]}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 120 }}
            >
                <Header title="MON COMPTE" />

                <View style={{ padding: 16, gap: 14 }}>
                    {/* ── Avatar ── */}
                    <View style={{ alignItems: "center", marginTop: 8, marginBottom: 8 }}>
                        <View style={{ position: "relative", marginBottom: 12 }}>
                            <TextureOverlay
                                style={{
                                    width: 110,
                                    height: 110,
                                    borderRadius: 55,
                                    backgroundColor: theme.brand,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    borderWidth: 1,
                                    borderColor: theme.border,
                                    shadowColor: theme.brand,
                                    shadowOpacity: 0.1,
                                    shadowRadius: 15,
                                }}
                            >
                                <LinearGradient
                                    colors={[theme.brand, "#2A5D4D"]}
                                    style={{
                                        position: "absolute",
                                        inset: 0,
                                        borderRadius: 55,
                                    }}
                                />
                                <Text
                                    style={{
                                        color: "#FFFFFF",
                                        fontSize: 32,
                                        fontWeight: "900",
                                        letterSpacing: 1,
                                    }}
                                >
                                    {initiales}
                                </Text>
                            </TextureOverlay>
                        </View>

                        <Text
                            style={{ color: theme.ink, fontSize: 24, fontWeight: "900" }}
                        >
                            {client?.prenom ?? "Client"} {client?.nom ?? ""}
                        </Text>
                        <Text
                            style={{ color: theme.muted, fontSize: 13, fontWeight: "700", marginTop: 4 }}
                        >
                            {client?.email ?? "artisan@caddie.fr"}
                        </Text>
                    </View>

                    {/* ── Tabs (minimalist sample) ── */}
                    <View
                        style={{
                            flexDirection: "row",
                            backgroundColor: theme.brandSoft,
                            padding: 6,
                            borderRadius: 24,
                            borderWidth: 1,
                            borderColor: theme.border,
                            marginBottom: 10,
                        }}
                    >
                        {TABS.map((t) => (
                            <TouchableOpacity
                                key={t.id}
                                onPress={() => setTab(t.id)}
                                style={{
                                    flex: 1,
                                    paddingVertical: 12,
                                    borderRadius: 18,
                                    backgroundColor: tab === t.id ? theme.card : "transparent",
                                    flexDirection: "row",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 8,
                                    shadowColor: theme.brand,
                                    shadowOpacity: tab === t.id ? 0.05 : 0,
                                    shadowRadius: 10,
                                    elevation: tab === t.id ? 2 : 0,
                                }}
                            >
                                <Ionicons
                                    name={
                                        t.id === "infos"
                                            ? "person-outline"
                                            : t.id === "points"
                                                ? "leaf-outline"
                                                : "card-outline"
                                    }
                                    size={18}
                                    color={tab === t.id ? theme.brand : theme.muted}
                                />
                                <Text
                                    style={{
                                        color: tab === t.id ? theme.brand : theme.muted,
                                        fontSize: 13,
                                        fontWeight: tab === t.id ? "800" : "600",
                                    }}
                                >
                                    {t.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                    {/* ── Tab Content ── */}
                    <View style={{ gap: 14 }}>
                        {/* ── Onglet Infos ── */}
                        {tab === "infos" && (
                            <View
                                style={{
                                    backgroundColor: theme.card,
                                    borderRadius: 20,
                                    borderWidth: 1,
                                    borderColor: theme.border,
                                    overflow: "hidden",
                                }}
                            >
                                {infoRows.map((row, i) => (
                                    <View
                                        key={row.label}
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            paddingHorizontal: 16,
                                            paddingVertical: 14,
                                            gap: 12,
                                            borderBottomWidth: i < infoRows.length - 1 ? 1 : 0,
                                            borderBottomColor: theme.border,
                                        }}
                                    >
                                        <View
                                            style={{
                                                backgroundColor: theme.bg,
                                                borderRadius: 10,
                                                width: 38,
                                                height: 38,
                                                alignItems: "center",
                                                justifyContent: "center",
                                            }}
                                        >
                                            <Feather name={row.icone} size={15} color={theme.brand} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={{
                                                    color: theme.muted,
                                                    fontSize: 10,
                                                    letterSpacing: 0.6,
                                                    textTransform: "uppercase",
                                                    marginBottom: 2,
                                                }}
                                            >
                                                {row.label}
                                            </Text>
                                            <Text
                                                style={{
                                                    color: theme.ink,
                                                    fontSize: 14,
                                                    fontWeight: "700",
                                                }}
                                            >
                                                {row.valeur ?? "—"}
                                            </Text>
                                        </View>
                                        <Feather name="chevron-right" size={15} color={theme.muted} />
                                    </View>
                                ))}
                                <View
                                    style={{
                                        padding: 16,
                                        borderTopWidth: 1,
                                        borderTopColor: theme.border,
                                    }}
                                >
                                    <TouchableOpacity
                                        onPress={() => router.push("/edit-profile" as any)}
                                        style={{
                                            backgroundColor: theme.bg,
                                            borderRadius: 12,
                                            borderColor: theme.brand,
                                            borderWidth: 1,
                                            paddingVertical: 14,
                                            alignItems: "center",
                                            flexDirection: "row",
                                            justifyContent: "center",
                                            gap: 8,
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <Feather name="edit-2" size={14} color={theme.brand} />
                                        <Text
                                            style={{
                                                color: theme.brand,
                                                fontWeight: "800",
                                                fontSize: 14,
                                            }}
                                        >
                                            {t("profile.editInfo")}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* ── Onglet Points ── */}
                        {tab === "points" && (
                            <View style={{ gap: 14 }}>
                                <View
                                    style={{
                                        backgroundColor: theme.card,
                                        borderRadius: 24,
                                        padding: 24,
                                        alignItems: "center",
                                        borderWidth: 1,
                                        borderColor: theme.border,
                                    }}
                                >
                                    <View
                                        style={{
                                            width: RING_SIZE + 40,
                                            height: RING_SIZE + 40,
                                            alignItems: "center",
                                            justifyContent: "center",
                                            position: "relative",
                                        }}
                                    >
                                        {/* Background Glow/Shadow effect */}
                                        <View
                                            style={{
                                                position: "absolute",
                                                width: RING_SIZE - 20,
                                                height: RING_SIZE - 20,
                                                borderRadius: (RING_SIZE - 20) / 2,
                                                backgroundColor: theme.brandSoft,
                                            }}
                                        />

                                        <Svg width={RING_SIZE} height={RING_SIZE}>
                                            <Defs>
                                                <SvgGradient
                                                    id="ringGradient"
                                                    x1="0%"
                                                    y1="0%"
                                                    x2="100%"
                                                    y2="100%"
                                                >
                                                    <Stop offset="0%" stopColor={theme.brand} />
                                                    <Stop offset="100%" stopColor="#8BFFAB" />
                                                </SvgGradient>
                                                <SvgGradient
                                                    id="goldGradient"
                                                    x1="0%"
                                                    y1="0%"
                                                    x2="100%"
                                                    y2="100%"
                                                >
                                                    <Stop offset="0%" stopColor="#F59E0B" />
                                                    <Stop offset="100%" stopColor="#FDE68A" />
                                                </SvgGradient>
                                            </Defs>

                                            {/* Background Track */}
                                            <Circle
                                                cx={CENTER}
                                                cy={CENTER}
                                                r={RADIUS}
                                                stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"}
                                                strokeWidth={STROKE}
                                                fill="none"
                                            />

                                            {/* Progress Arc */}
                                            <Circle
                                                cx={CENTER}
                                                cy={CENTER}
                                                r={RADIUS}
                                                stroke="url(#ringGradient)"
                                                strokeWidth={STROKE}
                                                strokeDasharray={CIRCUMFERENCE}
                                                strokeDashoffset={strokeDashoffset}
                                                strokeLinecap="round"
                                                fill="none"
                                                transform={`rotate(-90 ${CENTER} ${CENTER})`}
                                            />

                                            {/* Status Ticks */}
                                            <SvgLine
                                                {...l2000}
                                                stroke={
                                                    displayPoints >= 2000 ? "#94A3B8" : "rgba(148,163,184,0.3)"
                                                }
                                                strokeWidth={3}
                                                strokeLinecap="round"
                                            />
                                            <SvgLine
                                                {...l4000}
                                                stroke={
                                                    displayPoints >= 4000 ? "#F59E0B" : "rgba(245,158,11,0.3)"
                                                }
                                                strokeWidth={3}
                                                strokeLinecap="round"
                                            />
                                            <SvgLine
                                                {...l5000}
                                                stroke={displayPoints >= 5000 ? theme.brand : theme.brandSoft}
                                                strokeWidth={3}
                                                strokeLinecap="round"
                                            />
                                        </Svg>

                                        {/* Inner Content */}
                                        <View style={{ position: "absolute", alignItems: "center" }}>
                                            <Text
                                                style={{ color: theme.ink, fontWeight: "900", fontSize: 38 }}
                                            >
                                                {displayPoints}
                                            </Text>
                                            <Text
                                                style={{ color: theme.muted, fontSize: 13, fontWeight: "600" }}
                                            >
                                                {t("loyalty.points")}
                                            </Text>
                                        </View>
                                    </View>

                                    <Text
                                        style={{
                                            color: theme.muted,
                                            fontSize: 12,
                                            textAlign: "center",
                                            marginTop: 10,
                                        }}
                                    >
                                        {manquants > 0
                                            ? `Encore ${manquants.toLocaleString("fr-FR")} points pour votre prochain cadeau`
                                            : "Félicitations ! Votre bon est prêt. 🎉"}
                                    </Text>

                                    <TouchableOpacity
                                        onPress={() => router.push("/coupons" as any)}
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            gap: 8,
                                            paddingVertical: 14,
                                            marginTop: 20,
                                            backgroundColor:
                                                displayPoints >= 2000 ? theme.brandSoft : theme.bg,
                                            borderRadius: 20,
                                            paddingHorizontal: 20,
                                            width: "100%",
                                            borderWidth: 1,
                                            borderColor: theme.border,
                                        }}
                                        activeOpacity={0.7}
                                    >
                                        <Feather name="tag" size={16} color={theme.brand} />
                                        <Text
                                            style={{
                                                color: theme.brand,
                                                fontWeight: "800",
                                                fontSize: 15,
                                            }}
                                        >
                                            {displayPoints >= 2000
                                                ? t("loyalty.rewardReady")
                                                : t("loyalty.viewCoupons")}
                                        </Text>
                                    </TouchableOpacity>

                                    {progressRatio < 1 && (
                                        <TouchableOpacity
                                            onPress={() => addPoints(100)}
                                            style={{
                                                marginTop: 16,
                                                paddingVertical: 8,
                                                paddingHorizontal: 16,
                                                backgroundColor: theme.brandSoft,
                                                borderRadius: 12,
                                                borderWidth: 1,
                                                borderColor: theme.border,
                                            }}
                                        >
                                            <Text style={{ color: theme.brand, fontSize: 11, fontWeight: "800" }}>
                                                SIMULER +100 POINTS
                                            </Text>
                                        </TouchableOpacity>
                                    )}
                                </View>

                                {/* Historique */}
                                <View
                                    style={{
                                        backgroundColor: theme.card,
                                        borderRadius: 20,
                                        borderWidth: 1,
                                        borderColor: theme.border,
                                        overflow: "hidden",
                                    }}
                                >
                                    <View
                                        style={{
                                            paddingHorizontal: 16,
                                            paddingVertical: 14,
                                            borderBottomWidth: 1,
                                            borderBottomColor: theme.border,
                                            flexDirection: "row",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                        }}
                                    >
                                        <Text
                                            style={{
                                                color: theme.muted,
                                                fontSize: 10,
                                                fontWeight: "700",
                                                letterSpacing: 1.2,
                                                textTransform: "uppercase",
                                            }}
                                        >
                                            Historique des points
                                        </Text>
                                        <View
                                            style={{
                                                backgroundColor: theme.bg,
                                                borderRadius: 20,
                                                paddingHorizontal: 8,
                                                paddingVertical: 3,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    color: theme.brand,
                                                    fontSize: 11,
                                                    fontWeight: "700",
                                                }}
                                            >
                                                {(client?.pointsHistory ?? HISTORIQUE_POINTS).length}
                                            </Text>
                                        </View>
                                    </View>

                                    {(client?.pointsHistory ?? HISTORIQUE_POINTS).map((entree, i) => {
                                        const positif = entree.pts > 0;
                                        const historyArray = client?.pointsHistory ?? HISTORIQUE_POINTS;
                                        return (
                                            <View
                                                key={i}
                                                style={{
                                                    flexDirection: "row",
                                                    alignItems: "center",
                                                    paddingHorizontal: 16,
                                                    paddingVertical: 13,
                                                    gap: 12,
                                                    borderBottomWidth: i < historyArray.length - 1 ? 1 : 0,
                                                    borderBottomColor: theme.border,
                                                }}
                                            >
                                                <View
                                                    style={{
                                                        width: 36,
                                                        height: 36,
                                                        borderRadius: 10,
                                                        flexShrink: 0,
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        backgroundColor: positif ? theme.bg : theme.danger + "1A",
                                                    }}
                                                >
                                                    <Feather
                                                        name={entree.icone}
                                                        size={14}
                                                        color={positif ? theme.brand : theme.danger}
                                                    />
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text
                                                        style={{
                                                            color: theme.ink,
                                                            fontSize: 13,
                                                            fontWeight: "600",
                                                        }}
                                                    >
                                                        {entree.libelle}
                                                    </Text>
                                                    <Text
                                                        style={{ color: theme.muted, fontSize: 11, marginTop: 2 }}
                                                    >
                                                        {entree.date}
                                                    </Text>
                                                </View>
                                                <Text
                                                    style={{
                                                        fontSize: 13,
                                                        fontWeight: "900",
                                                        color: positif ? theme.brand : theme.danger,
                                                    }}
                                                >
                                                    {positif ? "+" : ""}
                                                    {entree.pts.toLocaleString("fr-FR")} pts
                                                </Text>
                                            </View>
                                        );
                                    })}
                                </View>
                            </View>
                        )}

                        {/* ── Onglet Paiement ── */}
                        {tab === "paiement" && (
                            <View style={{ gap: 16 }}>
                                {client?.cartePaiement ? (
                                    <View
                                        style={{
                                            backgroundColor: theme.card,
                                            borderRadius: 24,
                                            borderWidth: 1,
                                            borderColor: theme.border,
                                            overflow: "hidden",
                                        }}
                                    >
                                        <LinearGradient
                                            colors={[C.brandDeep, C.brand]}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 1 }}
                                            style={{ padding: 24, minHeight: 180, gap: 30 }}
                                        >
                                            <View
                                                style={{
                                                    flexDirection: "row",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: "#FFF",
                                                        fontSize: 18,
                                                        fontWeight: "900",
                                                        letterSpacing: 1,
                                                    }}
                                                >
                                                    {client.cartePaiement.brand.toUpperCase()}
                                                </Text>
                                                <Feather name="rss" size={24} color="#FFF" opacity={0.6} />
                                            </View>

                                            <Text
                                                style={{
                                                    color: "#FFF",
                                                    fontSize: 22,
                                                    fontWeight: "700",
                                                    letterSpacing: 2,
                                                }}
                                            >
                                                •••• •••• •••• {client.cartePaiement.lastFour}
                                            </Text>

                                            <View
                                                style={{
                                                    flexDirection: "row",
                                                    justifyContent: "space-between",
                                                    alignItems: "flex-end",
                                                }}
                                            >
                                                <View>
                                                    <Text
                                                        style={{
                                                            color: "rgba(255,255,255,0.6)",
                                                            fontSize: 10,
                                                            fontWeight: "700",
                                                            marginBottom: 2,
                                                        }}
                                                    >
                                                        EXPIRATION
                                                    </Text>
                                                    <Text
                                                        style={{ color: "#FFF", fontSize: 14, fontWeight: "700" }}
                                                    >
                                                        {client.cartePaiement.expiryMonth}/
                                                        {client.cartePaiement.expiryYear}
                                                    </Text>
                                                </View>
                                                <View style={{ width: 44, height: 28, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
                                                    <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '900' }}>CHIP</Text>
                                                </View>
                                            </View>
                                        </LinearGradient>

                                        <View
                                            style={{ padding: 16, flexDirection: "row", gap: 12 }}
                                        >
                                            <TouchableOpacity
                                                onPress={() => setPayModalVisible(true)}
                                                style={{
                                                    flex: 1,
                                                    backgroundColor: theme.bg,
                                                    borderRadius: 14,
                                                    paddingVertical: 12,
                                                    alignItems: "center",
                                                    borderWidth: 1,
                                                    borderColor: theme.border,
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: theme.ink,
                                                        fontWeight: "700",
                                                        fontSize: 13,
                                                    }}
                                                >
                                                    Modifier
                                                </Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                onPress={handleRemoveCard}
                                                style={{
                                                    flex: 1,
                                                    backgroundColor: theme.danger + "10",
                                                    borderRadius: 14,
                                                    paddingVertical: 12,
                                                    alignItems: "center",
                                                    borderWidth: 1,
                                                    borderColor: theme.danger + "40",
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: theme.danger,
                                                        fontWeight: "700",
                                                        fontSize: 13,
                                                    }}
                                                >
                                                    Supprimer
                                                </Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                ) : (
                                    <View
                                        style={{
                                            backgroundColor: theme.card,
                                            borderRadius: 24,
                                            borderWidth: 1,
                                            borderColor: theme.border,
                                            padding: 32,
                                            alignItems: "center",
                                            gap: 16,
                                        }}
                                    >
                                        <View
                                            style={{
                                                width: 64,
                                                height: 64,
                                                borderRadius: 32,
                                                backgroundColor: theme.brandSoft,
                                                alignItems: "center",
                                                justifyContent: "center",
                                            }}
                                        >
                                            <Feather name="credit-card" size={28} color={theme.brand} />
                                        </View>
                                        <View style={{ alignItems: "center" }}>
                                            <Text
                                                style={{ color: theme.ink, fontSize: 16, fontWeight: "900" }}
                                            >
                                                Aucune carte enregistrée
                                            </Text>
                                            <Text
                                                style={{
                                                    color: theme.muted,
                                                    fontSize: 13,
                                                    textAlign: "center",
                                                    marginTop: 4,
                                                    lineHeight: 18,
                                                }}
                                            >
                                                Ajoutez une méthode de paiement pour fluidifier vos passages
                                                en caisse.
                                            </Text>
                                        </View>
                                        <TouchableOpacity
                                            onPress={() => setPayModalVisible(true)}
                                            style={{
                                                backgroundColor: theme.brand,
                                                borderRadius: 16,
                                                paddingHorizontal: 24,
                                                paddingVertical: 14,
                                                marginTop: 8,
                                            }}
                                        >
                                            <Text style={{ color: "#FFF", fontWeight: "900" }}>
                                                Ajouter une carte
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        )}
                    </View>

                    {/* ── Déconnexion ── */}
                    {/* ── Section Wallet ── */}
                    {tab === "wallet" && (
                        <View style={{ gap: 24 }}>
                            <LinearGradient
                                colors={isDark ? ["#059669", "#064E3B"] : ["#10B981", "#059669"]}
                                style={{
                                    padding: 30,
                                    borderRadius: 32,
                                    shadowColor: "#059669",
                                    shadowOpacity: 0.3,
                                    shadowRadius: 20,
                                    shadowOffset: { width: 0, height: 10 },
                                    elevation: 10,
                                }}
                            >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <View>
                                        <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '800', letterSpacing: 1 }}>SOLDE DISPONIBLE</Text>
                                        <Text style={{ color: 'white', fontSize: 42, fontWeight: '900', marginTop: 8 }}>{walletBalance.toLocaleString("fr-FR")} <Text style={{ fontSize: 24 }}>DA</Text></Text>
                                    </View>
                                    <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', width: 50, height: 50, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
                                        <Feather name="wallet" size={28} color="white" />
                                    </View>
                                </View>
                                
                                <TouchableOpacity 
                                    activeOpacity={0.9}
                                    onPress={() => setWalletModalVisible(true)}
                                    style={{ 
                                        backgroundColor: 'white', 
                                        borderRadius: 20, 
                                        paddingVertical: 18, 
                                        alignItems: 'center', 
                                        marginTop: 30,
                                        flexDirection: 'row',
                                        justifyContent: 'center',
                                        gap: 10
                                    }}
                                >
                                    <Feather name="plus-circle" size={20} color="#059669" />
                                    <Text style={{ color: '#059669', fontSize: 16, fontWeight: '900' }}>RECHARGER LE WALLET</Text>
                                </TouchableOpacity>
                            </LinearGradient>

                            <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: theme.border }}>
                                <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '900', marginBottom: 20 }}>Dernières Transactions</Text>
                                <View style={{ gap: 16 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                                        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                                            <Feather name="shopping-bag" size={20} color={theme.brand} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ color: theme.ink, fontSize: 15, fontWeight: '800' }}>Achat Supermarché</Text>
                                            <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600' }}>Aujourd'hui, 14:32</Text>
                                        </View>
                                        <Text style={{ color: theme.danger, fontSize: 16, fontWeight: '900' }}>-1,240 DA</Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                                        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#E0F2FE', alignItems: 'center', justifyContent: 'center' }}>
                                            <Feather name="download" size={20} color="#0EA5E9" />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ color: theme.ink, fontSize: 15, fontWeight: '800' }}>Rechargement Wallet</Text>
                                            <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600' }}>Hier, 09:15</Text>
                                        </View>
                                        <Text style={{ color: '#10B981', fontSize: 16, fontWeight: '900' }}>+5,000 DA</Text>
                                    </View>
                                </View>
                            </View>
                        </View>
                    )}

                    <TouchableOpacity
                        onPress={handleSignOut}
                        style={{
                            marginTop: 10,
                            marginBottom: 20,
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: theme.danger,
                            backgroundColor: theme.danger + "10",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                            paddingVertical: 14,
                        }}
                        activeOpacity={0.8}
                    >
                        <Feather name="log-out" size={16} color={theme.danger} />
                        <Text
                            style={{
                                color: theme.danger,
                                fontSize: 13,
                                fontWeight: "700",
                                letterSpacing: 0.5,
                            }}
                        >
                            {t("profile.logout")}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Modal Paiement */}
                <Modal
                    visible={payModalVisible}
                    animationType="slide"
                    transparent
                    onRequestClose={() => setPayModalVisible(false)}
                >
                    <View
                        style={{
                            flex: 1,
                            backgroundColor: "rgba(0,0,0,0.5)",
                            justifyContent: "flex-end",
                        }}
                    >
                        <KeyboardAvoidingView
                            behavior={Platform.OS === "ios" ? "padding" : "height"}
                            style={{
                                backgroundColor: theme.card,
                                borderTopLeftRadius: 32,
                                borderTopRightRadius: 32,
                                padding: 24,
                                paddingBottom: Platform.OS === "ios" ? 40 : 24,
                            }}
                        >
                            <View
                                style={{
                                    flexDirection: "row",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    marginBottom: 24,
                                }}
                            >
                                <Text
                                    style={{ color: theme.ink, fontSize: 20, fontWeight: "900" }}
                                >
                                    Détails de la carte
                                </Text>
                                <TouchableOpacity onPress={() => setPayModalVisible(false)}>
                                    <Feather name="x" size={24} color={theme.muted} />
                                </TouchableOpacity>
                            </View>

                            <View style={{ gap: 20 }}>
                                <View>
                                    <Text
                                        style={{
                                            color: theme.muted,
                                            fontSize: 12,
                                            fontWeight: "700",
                                            marginBottom: 8,
                                        }}
                                    >
                                        NUMÉRO DE CARTE
                                    </Text>
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            backgroundColor: theme.bg,
                                            borderRadius: 16,
                                            borderWidth: 1,
                                            borderColor: theme.border,
                                            paddingHorizontal: 16,
                                        }}
                                    >
                                        <Feather name="credit-card" size={18} color={theme.brand} />
                                        <TextInput
                                            style={{
                                                flex: 1,
                                                height: 54,
                                                marginLeft: 12,
                                                color: theme.ink,
                                                fontSize: 16,
                                                fontWeight: "600",
                                            }}
                                            placeholder="0000 0000 0000 0000"
                                            placeholderTextColor={theme.muted + "80"}
                                            keyboardType="numeric"
                                            value={cardNumber}
                                            onChangeText={(t) => setCardNumber(formatCardNumber(t))}
                                        />
                                        <Text style={{ color: theme.brand, fontWeight: '800', fontSize: 10 }}>{cardNumber.length > 0 ? getCardBrand(cardNumber) : ''}</Text>
                                    </View>
                                </View>

                                <View style={{ flexDirection: "row", gap: 16 }}>
                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={{
                                                color: theme.muted,
                                                fontSize: 12,
                                                fontWeight: "700",
                                                marginBottom: 8,
                                            }}
                                        >
                                            EXPIRATION
                                        </Text>
                                        <TextInput
                                            style={{
                                                backgroundColor: theme.bg,
                                                borderRadius: 16,
                                                borderWidth: 1,
                                                borderColor: theme.border,
                                                height: 54,
                                                paddingHorizontal: 16,
                                                color: theme.ink,
                                                fontSize: 16,
                                                fontWeight: "600",
                                            }}
                                            placeholder="MM/YY"
                                            placeholderTextColor={theme.muted + "80"}
                                            keyboardType="numeric"
                                            value={cardExpiry}
                                            onChangeText={(t) => setCardExpiry(formatExpiry(t))}
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={{
                                                color: theme.muted,
                                                fontSize: 12,
                                                fontWeight: "700",
                                                marginBottom: 8,
                                            }}
                                        >
                                            CVV
                                        </Text>
                                        <TextInput
                                            style={{
                                                backgroundColor: theme.bg,
                                                borderRadius: 16,
                                                borderWidth: 1,
                                                borderColor: theme.border,
                                                height: 54,
                                                paddingHorizontal: 16,
                                                color: theme.ink,
                                                fontSize: 16,
                                                fontWeight: "600",
                                            }}
                                            placeholder="123"
                                            placeholderTextColor={theme.muted + "80"}
                                            keyboardType="numeric"
                                            secureTextEntry
                                            maxLength={3}
                                            value={cardCvv}
                                            onChangeText={setCardCvv}
                                        />
                                    </View>
                                </View>

                                <TouchableOpacity
                                    onPress={handleSaveCard}
                                    style={{
                                        backgroundColor: theme.brand,
                                        borderRadius: 18,
                                        height: 58,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        marginTop: 8,
                                    }}
                                >
                                    <Text
                                        style={{ color: "#FFF", fontSize: 16, fontWeight: "900" }}
                                    >
                                        Enregistrer la carte
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </KeyboardAvoidingView>
                    </View>
                </Modal>



                <View style={{ height: 20 }}></View>
                {/* Modal Recharge Wallet */}
                <Modal
                    visible={walletModalVisible}
                    animationType="fade"
                    transparent
                    onRequestClose={() => setWalletModalVisible(false)}
                >
                    <View
                        style={{
                            flex: 1,
                            backgroundColor: "rgba(0,0,0,0.6)",
                            justifyContent: "center",
                            padding: 24,
                        }}
                    >
                        <KeyboardAvoidingView
                            behavior={Platform.OS === "ios" ? "padding" : "height"}
                        >
                            <View
                                style={{
                                    backgroundColor: theme.card,
                                    borderRadius: 32,
                                    padding: 24,
                                    shadowColor: "#000",
                                    shadowOpacity: 0.2,
                                    shadowRadius: 15,
                                    elevation: 10,
                                }}
                            >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                                    <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900' }}>Recharger mon Wallet</Text>
                                    <TouchableOpacity onPress={() => setWalletModalVisible(false)}>
                                        <Feather name="x" size={24} color={theme.muted} />
                                    </TouchableOpacity>
                                </View>

                                <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '700', marginBottom: 16 }}>SÉLECTIONNER UN MONTANT</Text>
                                
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
                                    {["1000", "2000", "5000", "10000"].map((amt) => (
                                        <TouchableOpacity 
                                            key={amt}
                                            onPress={() => setTopUpAmount(amt)}
                                            style={{ 
                                                flex: 1, 
                                                minWidth: '45%',
                                                paddingVertical: 14, 
                                                borderRadius: 16, 
                                                borderWidth: 2, 
                                                borderColor: topUpAmount === amt ? theme.brand : theme.border,
                                                backgroundColor: topUpAmount === amt ? theme.brandSoft : theme.bg,
                                                alignItems: 'center'
                                            }}
                                        >
                                            <Text style={{ color: topUpAmount === amt ? theme.brand : theme.ink, fontSize: 16, fontWeight: '900' }}>{amt} DA</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '700', marginBottom: 8 }}>MONTANT PERSONNALISÉ</Text>
                                <View style={{ 
                                    flexDirection: 'row', 
                                    alignItems: 'center', 
                                    backgroundColor: theme.bg, 
                                    borderRadius: 16, 
                                    borderWidth: 1, 
                                    borderColor: theme.border,
                                    paddingHorizontal: 16,
                                    marginBottom: 32
                                }}>
                                    <Text style={{ color: theme.muted, fontSize: 18, fontWeight: '800' }}>DA</Text>
                                    <TextInput 
                                        style={{ flex: 1, height: 60, marginLeft: 12, color: theme.ink, fontSize: 20, fontWeight: '900' }}
                                        placeholder="0.00"
                                        placeholderTextColor={theme.muted + '80'}
                                        keyboardType="numeric"
                                        value={topUpAmount}
                                        onChangeText={setTopUpAmount}
                                    />
                                </View>

                                <TouchableOpacity 
                                    activeOpacity={0.9}
                                    onPress={async () => {
                                        const amt = parseFloat(topUpAmount);
                                        if (isNaN(amt) || amt <= 0) {
                                            Alert.alert("Erreur", "Veuillez entrer un montant valide.");
                                            return;
                                        }
                                        await topUpWallet(amt);
                                        setWalletModalVisible(false);
                                        setTopUpAmount("");
                                        Alert.alert("Succès", `Votre wallet a été rechargé de ${amt} DA.`);
                                    }}
                                    style={{ 
                                        backgroundColor: theme.brand, 
                                        borderRadius: 20, 
                                        paddingVertical: 18, 
                                        alignItems: 'center',
                                        shadowColor: theme.brand,
                                        shadowOpacity: 0.3,
                                        shadowRadius: 10,
                                        elevation: 5
                                    }}
                                >
                                    <Text style={{ color: 'white', fontSize: 16, fontWeight: '900' }}>CONFIRMER LA RECHARGE</Text>
                                </TouchableOpacity>
                            </View>
                        </KeyboardAvoidingView>
                    </View>
                </Modal>
            </ScrollView>
        </SafeAreaView>
    );
}
