import { paymentsApi } from "@/src/api/payments";
import { productsApi } from "@/src/api/products";
import { recusApi } from "@/src/api/recus";
import Header from "@/src/components/Header";
import { SkeletonGrid } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useUserContext } from "@/src/context/UserContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { formatDate } from "@/src/utils/format";
import { showToast } from "@/src/utils/toast";
import { Feather, FontAwesome, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Linking,
    Modal,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
    Circle,
    Defs,
    Stop,
    Svg,
    LinearGradient as SvgGradient,
} from "react-native-svg";

type Tab = "infos" | "points" | "wallet" | "favoris";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const COLUMN_COUNT = 2;
const CARD_MARGIN = 8;
const CARD_WIDTH =
    (SCREEN_WIDTH - 32 - CARD_MARGIN * (COLUMN_COUNT - 1)) / COLUMN_COUNT;

function FavoriteProductCard({
    product,
    onToggleFavorite,
    onPress,
    onAddToCart,
    theme,
    isDark,
}: {
    product: Product;
    onToggleFavorite: (p: Product) => void;
    onPress: () => void;
    onAddToCart: (p: Product) => void;
    theme: any;
    isDark: boolean;
}) {
    return (
        <TextureOverlay
            style={{
                width: CARD_WIDTH,
                backgroundColor: theme.card,
                borderTopLeftRadius: 32,
                borderTopRightRadius: 8,
                borderBottomLeftRadius: 8,
                borderBottomRightRadius: 32,
                padding: 8,
                borderWidth: 1,
                borderColor: theme.border,
                marginBottom: 16,
                shadowColor: theme.brand,
                shadowOpacity: isDark ? 0.3 : 0.04,
                shadowRadius: 15,
                shadowOffset: { width: 0, height: 6 },
                elevation: 3,
            }}
        >
            <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
                <View
                    style={{
                        height: 120,
                        backgroundColor: theme.brandSoft,
                        borderTopLeftRadius: 28,
                        borderTopRightRadius: 4,
                        borderBottomLeftRadius: 4,
                        borderBottomRightRadius: 28,
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    {product.image ? (
                        <Image
                            source={{ uri: product.image }}
                            style={{ width: "70%", height: "70%" }}
                            resizeMode="contain"
                        />
                    ) : (
                        <Feather
                            name={
                                typeof product.icon === "string"
                                    ? (product.icon as any)
                                    : "package"
                            }
                            size={48}
                            color={theme.brand}
                        />
                    )}
                    <TouchableOpacity
                        onPress={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(product);
                        }}
                        style={{
                            position: "absolute",
                            top: 10,
                            right: 10,
                            backgroundColor: theme.card,
                            padding: 8,
                            borderRadius: 12,
                            shadowColor: "#000",
                            shadowOpacity: 0.1,
                            shadowRadius: 4,
                            elevation: 2,
                        }}
                    >
                        <FontAwesome name="heart" size={16} color={theme.danger} />
                    </TouchableOpacity>
                </View>

                <View style={{ padding: 12 }}>
                    <Text
                        style={{ color: theme.ink, fontSize: 13, fontWeight: "800" }}
                        numberOfLines={1}
                    >
                        {product.name}
                    </Text>
                    <Text style={{ color: theme.muted, fontSize: 11, marginTop: 2 }}>
                        {product.unit}
                    </Text>

                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                            marginTop: 10,
                        }}
                    >
                        <Text
                            style={{ color: theme.accent, fontSize: 16, fontWeight: "900" }}
                        >
                            {product.price} DA
                        </Text>
                        <TouchableOpacity
                            onPress={(e) => {
                                e.stopPropagation();
                                onAddToCart(product);
                            }}
                            style={{
                                backgroundColor: theme.brand,
                                width: 32,
                                height: 32,
                                borderRadius: 12,
                                alignItems: "center",
                                justifyContent: "center",
                                marginLeft: "auto",
                            }}
                        >
                            <Feather name="plus" size={18} color="#FFF" />
                        </TouchableOpacity>
                    </View>
                </View>
            </TouchableOpacity>
        </TextureOverlay>
    );
}

const RING_SIZE = 180;
const STROKE = 14;
const RADIUS = (RING_SIZE - STROKE) / 2;
const MAX_RING_PTS = 5000;

export default function ProfilScreen() {
    const { t } = useTranslation();
    const { client, signOut, points: authPoints, walletBalance, toggleFavorite } = useAuth();
    const { updateCartePaiement } = useUserContext();

    // ── Local stubs for features not yet on the backend ──
    const topUpWallet = async (amount: number) => {
        try {
            const res = await paymentsApi.walletTopUp(amount);
            const checkoutUrl: string | undefined = res?.data?.data?.checkoutUrl;
            if (checkoutUrl) {
                await Linking.openURL(checkoutUrl);
            } else {
                Alert.alert("Erreur", "Aucune URL de paiement reçue. Réessayez.");
            }
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ??
                "Impossible de lancer le rechargement. Vérifiez votre connexion.";
            Alert.alert("Erreur", msg);
        }
    };

    const displayPoints = authPoints ?? 0;
    const { addToCart } = useCart();
    const { theme, isDark } = useTheme();
    const router = useRouter();
    const [tab, setTab] = useState<Tab>("infos");
    const params = useLocalSearchParams<{ tab?: string }>();

    useEffect(() => {
        if (params.tab === "points") {
            setTab("points");
        } else if (params.tab === "wallet") {
            setTab("wallet");
        } else if (params.tab === "favoris") {
            setTab("favoris");
        }
    }, [params.tab]);

    // ── Favoris Logic ──
    const [allProducts, setAllProducts] = React.useState<Product[]>([]);
    const [favLoading, setFavLoading] = React.useState(true);

    const fetchProducts = React.useCallback(async () => {
        try {
            const data = await productsApi.getAll();
            const mapped = (Array.isArray(data) ? data : []).map((p: any) =>
                mapBackendProduct(p),
            );
            setAllProducts(mapped);
        } catch {
        } finally {
            setFavLoading(false);
        }
    }, []);

    useEffect(() => {
        if (tab === "favoris") {
            fetchProducts();
        }
    }, [tab, fetchProducts]);

    const favoriteIds = React.useMemo(() => {
        const ids = new Set<string>();
        const favs = client?.favorites ?? client?.favoris ?? [];
        for (const f of favs as any[]) {
            const id = f.id ?? f.idProduit;
            if (id != null) ids.add(String(id));
        }
        return ids;
    }, [client?.favorites, client?.favoris]);

    const favoriteProducts = React.useMemo(
        () => allProducts.filter((p) => favoriteIds.has(String(p.id))),
        [allProducts, favoriteIds],
    );

    const handleToggleFavorite = React.useCallback(
        (product: Product) => {
            const isFav = favoriteIds.has(String(product.id));
            toggleFavorite({ id: product.id });
            showToast(isFav ? "Retiré des favoris" : "Ajouté aux favoris", product.name);
        },
        [toggleFavorite, favoriteIds],
    );
    const initiales =
        `${client?.prenom?.[0] ?? ""}${client?.nom?.[0] ?? ""}`.toUpperCase();
    const screenBg = theme.screen;
    const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
    const progressRatio = Math.min(displayPoints / MAX_RING_PTS, 1);
    const strokeDashoffset = CIRCUMFERENCE * (1 - progressRatio);

    const CENTER = RING_SIZE / 2;

    // ── Payment Form State ──
    const [payModalVisible, setPayModalVisible] = useState(false);
    const [cardNumber, setCardNumber] = useState("");
    const [cardExpiry, setCardExpiry] = useState("");
    const [cardCvv, setCardCvv] = useState("");

    // ── Wallet State ──
    const [walletModalVisible, setWalletModalVisible] = useState(false);
    const [topUpAmount, setTopUpAmount] = useState("");

    // ── Points & Wallet History Logic ──
    const [pointsHistory, setPointsHistory] = useState<any[]>([]);
    const [walletHistory, setWalletHistory] = useState<any[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(true);

    const fetchHistory = useCallback(async () => {
        try {
            setLoadingHistory(true);
            // Both points history and wallet history come from receipts —
            // /fidelite/* endpoints don't exist on the backend.
            const recRes = await recusApi.getAll();
            const recData = Array.isArray(recRes)
                ? recRes
                : ((recRes as any)?.data ?? []);

            setPointsHistory(recData);
            setWalletHistory(recData.slice(0, 5));
        } catch (err) {
            console.log("[Profil] Failed to fetch history", err);
            setPointsHistory([]);
            setWalletHistory([]);
        } finally {
            setLoadingHistory(false);
        }
    }, []);

    useEffect(() => {
        if (tab === "points" || tab === "wallet") {
            fetchHistory();
        }
    }, [tab, fetchHistory]);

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
        return cleaned;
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
            { id: "wallet", label: "Wallet", icone: "wallet" },
            { id: "favoris", label: "Favoris", icone: "heart" },
        ];

    const createdAt = client?.createdAt ? new Date(client.createdAt) : null;
    const infoRows: {
        icone: React.ComponentProps<typeof Feather>["name"];
        label: string;
        valeur: string | undefined;
        isEditable?: boolean;
    }[] = [
            {
                icone: "user",
                label: t("profile.fullName"),
                valeur: `${client?.prenom ?? ""} ${client?.nom ?? ""}`.trim() || "—",
                isEditable: true,
            },
            {
                icone: "at-sign",
                label: t("profile.username"),
                valeur: client?.username,
                isEditable: true,
            },
            {
                icone: "phone",
                label: t("profile.phone"),
                valeur: client?.numTelephone,
                isEditable: true,
            },
            {
                icone: "mail",
                label: t("profile.email"),
                valeur: client?.email,
                isEditable: false,
            },
            {
                icone: "alert-triangle",
                label: "Allergies",
                valeur:
                    client?.allergies && client.allergies.length > 0
                        ? client.allergies.join(", ")
                        : "Aucune",
                isEditable: true,
            },
            {
                icone: "settings",
                label: "Préférences",
                valeur:
                    client?.preferences && client.preferences.length > 0
                        ? client.preferences.join(", ")
                        : "Aucune",
                isEditable: true,
            },
            {
                icone: "calendar",
                label: t("profile.memberSince"),
                valeur: createdAt ? formatDate(createdAt) : "—",
                isEditable: false,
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

                        <Text style={{ color: theme.ink, fontSize: 24, fontWeight: "900" }}>
                            {client?.prenom ?? "Client"} {client?.nom ?? ""}
                        </Text>
                        <Text
                            style={{
                                color: theme.muted,
                                fontSize: 13,
                                fontWeight: "700",
                                marginTop: 4,
                            }}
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
                                                : t.id === "wallet"
                                                    ? "card-outline"
                                                    : "heart-outline"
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
                                        {row.isEditable !== false && (
                                            <Feather
                                                name="chevron-right"
                                                size={15}
                                                color={theme.muted}
                                            />
                                        )}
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
                                                stroke={
                                                    isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"
                                                }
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
                                        </Svg>

                                        {/* Inner Content */}
                                        <View
                                            style={{ position: "absolute", alignItems: "center" }}
                                        >
                                            <Text
                                                style={{
                                                    color: theme.ink,
                                                    fontWeight: "900",
                                                    fontSize: 38,
                                                }}
                                            >
                                                {displayPoints}
                                            </Text>
                                            <Text
                                                style={{
                                                    color: theme.muted,
                                                    fontSize: 13,
                                                    fontWeight: "600",
                                                }}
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
                                        Gérez vos points de fidélité et profitez d'avantages
                                        exclusifs.
                                    </Text>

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
                                                {pointsHistory.length}
                                            </Text>
                                        </View>
                                    </View>

                                    {pointsHistory.length === 0 ? (
                                        <View style={{ padding: 24, alignItems: "center" }}>
                                            <Text style={{ color: theme.muted }}>
                                                Aucun historique disponible
                                            </Text>
                                        </View>
                                    ) : (
                                        pointsHistory.map((entree, i) => {
                                            const amount = Number(entree.amount) || 0;
                                            const positif = amount > 0;
                                            return (
                                                <View
                                                    key={entree.id || i}
                                                    style={{
                                                        flexDirection: "row",
                                                        alignItems: "center",
                                                        paddingHorizontal: 16,
                                                        paddingVertical: 13,
                                                        gap: 12,
                                                        borderBottomWidth:
                                                            i < pointsHistory.length - 1 ? 1 : 0,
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
                                                            backgroundColor: positif
                                                                ? theme.bg
                                                                : theme.danger + "1A",
                                                        }}
                                                    >
                                                        <Feather
                                                            name={positif ? "plus-circle" : "minus-circle"}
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
                                                            {entree.description ||
                                                                (positif
                                                                    ? "Gain de points"
                                                                    : "Utilisation de points")}
                                                        </Text>
                                                        <Text
                                                            style={{
                                                                color: theme.muted,
                                                                fontSize: 11,
                                                                marginTop: 2,
                                                            }}
                                                        >
                                                            {formatDate(new Date(entree.createdAt))}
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
                                                        {amount.toLocaleString("fr-FR")} pts
                                                    </Text>
                                                </View>
                                            );
                                        })
                                    )}
                                </View>
                            </View>
                        )}

                        {/* ── Onglet Favoris ── */}
                        {tab === "favoris" && (
                            <View style={{ gap: 14 }}>
                                {favLoading ? (
                                    <View style={{ paddingTop: 16 }}>
                                        <SkeletonGrid columns={2} rows={3} cardWidth={CARD_WIDTH} />
                                    </View>
                                ) : favoriteProducts.length === 0 ? (
                                    <View
                                        style={{
                                            alignItems: "center",
                                            marginTop: 40,
                                            paddingHorizontal: 40,
                                            paddingBottom: 40,
                                        }}
                                    >
                                        <View
                                            style={{
                                                backgroundColor: theme.brandSoft,
                                                padding: 24,
                                                borderRadius: 100,
                                                marginBottom: 16,
                                            }}
                                        >
                                            <Feather name="heart" size={36} color={theme.muted} />
                                        </View>
                                        <Text
                                            style={{
                                                color: theme.ink,
                                                fontSize: 16,
                                                fontWeight: "900",
                                                textAlign: "center",
                                            }}
                                        >
                                            Aucun favori
                                        </Text>
                                        <Text
                                            style={{
                                                color: theme.muted,
                                                fontSize: 13,
                                                textAlign: "center",
                                                marginTop: 6,
                                                lineHeight: 20,
                                            }}
                                        >
                                            Appuyez sur le coeur d'un produit pour l'ajouter ici.
                                        </Text>
                                    </View>
                                ) : (
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            flexWrap: "wrap",
                                            justifyContent: "space-between",
                                        }}
                                    >
                                        {favoriteProducts.map((item) => (
                                            <FavoriteProductCard
                                                key={item.id}
                                                product={item}
                                                onToggleFavorite={handleToggleFavorite}
                                                onPress={() =>
                                                    router.push(`/(cart)/product/${item.id}` as any)
                                                }
                                                onAddToCart={(p) => {
                                                    addToCart(p);
                                                    showToast("Ajouté au panier", p.name);
                                                }}
                                                theme={theme}
                                                isDark={isDark}
                                            />
                                        ))}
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
                                colors={
                                    isDark ? ["#059669", "#064E3B"] : ["#10B981", "#059669"]
                                }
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
                                <View
                                    style={{
                                        flexDirection: "row",
                                        justifyContent: "space-between",
                                        alignItems: "flex-start",
                                    }}
                                >
                                    <View>
                                        <Text
                                            style={{
                                                color: "rgba(255,255,255,0.7)",
                                                fontSize: 13,
                                                fontWeight: "800",
                                                letterSpacing: 1,
                                            }}
                                        >
                                            SOLDE DISPONIBLE
                                        </Text>
                                        <Text
                                            style={{
                                                color: "white",
                                                fontSize: 42,
                                                fontWeight: "900",
                                                marginTop: 8,
                                            }}
                                        >
                                            {walletBalance.toLocaleString("fr-FR")}{" "}
                                            <Text style={{ fontSize: 24 }}>DA</Text>
                                        </Text>
                                    </View>
                                    <View
                                        style={{
                                            backgroundColor: "rgba(255,255,255,0.2)",
                                            width: 50,
                                            height: 50,
                                            borderRadius: 18,
                                            alignItems: "center",
                                            justifyContent: "center",
                                        }}
                                    >
                                        <Feather name="wallet" size={28} color="white" />
                                    </View>
                                </View>

                                <TouchableOpacity
                                    activeOpacity={0.9}
                                    onPress={() => setWalletModalVisible(true)}
                                    style={{
                                        backgroundColor: "white",
                                        borderRadius: 20,
                                        paddingVertical: 18,
                                        alignItems: "center",
                                        marginTop: 30,
                                        flexDirection: "row",
                                        justifyContent: "center",
                                        gap: 10,
                                    }}
                                >
                                    <Feather name="plus-circle" size={20} color="#059669" />
                                    <Text
                                        style={{
                                            color: "#059669",
                                            fontSize: 16,
                                            fontWeight: "900",
                                        }}
                                    >
                                        RECHARGER LE WALLET
                                    </Text>
                                </TouchableOpacity>
                            </LinearGradient>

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
                                        fontSize: 18,
                                        fontWeight: "900",
                                        marginBottom: 20,
                                    }}
                                >
                                    Dernières Transactions
                                </Text>
                                <View style={{ gap: 16 }}>
                                    {walletHistory.length === 0 ? (
                                        <View style={{ padding: 20, alignItems: "center" }}>
                                            <Text style={{ color: theme.muted }}>
                                                Aucune transaction récente
                                            </Text>
                                        </View>
                                    ) : (
                                        walletHistory.map((recu, i) => (
                                            <View
                                                key={recu.id || i}
                                                style={{
                                                    flexDirection: "row",
                                                    alignItems: "center",
                                                    gap: 16,
                                                }}
                                            >
                                                <View
                                                    style={{
                                                        width: 44,
                                                        height: 44,
                                                        borderRadius: 14,
                                                        backgroundColor: theme.brandSoft,
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                    }}
                                                >
                                                    <Feather
                                                        name="shopping-bag"
                                                        size={20}
                                                        color={theme.brand}
                                                    />
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text
                                                        style={{
                                                            color: theme.ink,
                                                            fontSize: 15,
                                                            fontWeight: "800",
                                                        }}
                                                    >
                                                        Achat Caddie
                                                    </Text>
                                                    <Text
                                                        style={{
                                                            color: theme.muted,
                                                            fontSize: 12,
                                                            fontWeight: "600",
                                                        }}
                                                    >
                                                        {formatDate(
                                                            new Date(recu.dateCreation || recu.createdAt),
                                                        )}
                                                    </Text>
                                                </View>
                                                <Text
                                                    style={{
                                                        color: theme.danger,
                                                        fontSize: 16,
                                                        fontWeight: "900",
                                                    }}
                                                >
                                                    -{recu.total?.toLocaleString("fr-FR") ?? "0"} DA
                                                </Text>
                                            </View>
                                        ))
                                    )}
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
                                        <Text
                                            style={{
                                                color: theme.brand,
                                                fontWeight: "800",
                                                fontSize: 10,
                                            }}
                                        >
                                            {cardNumber.length > 0 ? getCardBrand(cardNumber) : ""}
                                        </Text>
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
                                <View
                                    style={{
                                        flexDirection: "row",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        marginBottom: 24,
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: theme.ink,
                                            fontSize: 20,
                                            fontWeight: "900",
                                        }}
                                    >
                                        Recharger mon Wallet
                                    </Text>
                                    <TouchableOpacity
                                        onPress={() => setWalletModalVisible(false)}
                                    >
                                        <Feather name="x" size={24} color={theme.muted} />
                                    </TouchableOpacity>
                                </View>

                                <Text
                                    style={{
                                        color: theme.muted,
                                        fontSize: 13,
                                        fontWeight: "700",
                                        marginBottom: 16,
                                    }}
                                >
                                    SÉLECTIONNER UN MONTANT
                                </Text>

                                <View
                                    style={{
                                        flexDirection: "row",
                                        flexWrap: "wrap",
                                        gap: 12,
                                        marginBottom: 24,
                                    }}
                                >
                                    {["1000", "2000", "5000", "10000"].map((amt) => (
                                        <TouchableOpacity
                                            key={amt}
                                            onPress={() => setTopUpAmount(amt)}
                                            style={{
                                                flex: 1,
                                                minWidth: "45%",
                                                paddingVertical: 14,
                                                borderRadius: 16,
                                                borderWidth: 2,
                                                borderColor:
                                                    topUpAmount === amt ? theme.brand : theme.border,
                                                backgroundColor:
                                                    topUpAmount === amt ? theme.brandSoft : theme.bg,
                                                alignItems: "center",
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    color: topUpAmount === amt ? theme.brand : theme.ink,
                                                    fontSize: 16,
                                                    fontWeight: "900",
                                                }}
                                            >
                                                {amt} DA
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <Text
                                    style={{
                                        color: theme.muted,
                                        fontSize: 13,
                                        fontWeight: "700",
                                        marginBottom: 8,
                                    }}
                                >
                                    MONTANT PERSONNALISÉ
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
                                        marginBottom: 32,
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: theme.muted,
                                            fontSize: 18,
                                            fontWeight: "800",
                                        }}
                                    >
                                        DA
                                    </Text>
                                    <TextInput
                                        style={{
                                            flex: 1,
                                            height: 60,
                                            marginLeft: 12,
                                            color: theme.ink,
                                            fontSize: 20,
                                            fontWeight: "900",
                                        }}
                                        placeholder="0.00"
                                        placeholderTextColor={theme.muted + "80"}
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
                                            Alert.alert(
                                                "Erreur",
                                                "Veuillez entrer un montant valide.",
                                            );
                                            return;
                                        }
                                        // Close the modal first, then open the Chargily checkout
                                        // page. The payment gateway will redirect back on success
                                        // — no premature "rechargé" alert here.
                                        setWalletModalVisible(false);
                                        setTopUpAmount("");
                                        await topUpWallet(amt);
                                    }}
                                    style={{
                                        backgroundColor: theme.brand,
                                        borderRadius: 20,
                                        paddingVertical: 18,
                                        alignItems: "center",
                                        shadowColor: theme.brand,
                                        shadowOpacity: 0.3,
                                        shadowRadius: 10,
                                        elevation: 5,
                                    }}
                                >
                                    <Text
                                        style={{ color: "white", fontSize: 16, fontWeight: "900" }}
                                    >
                                        CONFIRMER LA RECHARGE
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </KeyboardAvoidingView>
                    </View>
                </Modal>
            </ScrollView>
        </SafeAreaView>
    );
}