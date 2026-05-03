import { CategoryPieChart } from "@/src/components/charts/CategoryPieChart";
import { WeeklyBarChart } from "@/src/components/charts/WeeklyBarChart";
import Header from "@/src/components/Header";
import {
    Skeleton,
    SkeletonPurchaseCard,
} from "@/src/components/SkeletonLoader";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { mapBackendProduct } from "@/src/data/products";
import {
    PurchaseRecord,
    usePurchaseHistory
} from "@/src/hooks/usePurchaseHistory";
import { C } from "@/src/theme";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    FlatList,
    Modal,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(d: Date): string {
    return d.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function formatDA(amount: number): string {
    return `${Math.round(amount).toLocaleString("fr-FR")} DA`;
}

function shortRecu(numRecu: string): string {
    return numRecu.slice(-8).toUpperCase();
}

const PAYMENT_LABELS: Record<string, string> = {
    CARTE_DE_CREDIT: "Carte",
    "Carte De Credit": "Carte",
    CARTE_FIDELITE: "Fidelite",
    "Carte Fidelite": "Fidelite",
};

function paymentLabel(method: string): string {
    return PAYMENT_LABELS[method] ?? method;
}

// ── Summary Stats ────────────────────────────────────────────────────────────

function useSummaryStats(purchases: PurchaseRecord[]) {
    return useMemo(() => {
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

        const thisMonth = purchases.filter((p) => p.date >= monthStart);
        const totalSpendMonth = thisMonth.reduce((s, p) => s + p.total, 0);
        const visitCount = thisMonth.length;
        const avgBasket = visitCount > 0 ? totalSpendMonth / visitCount : 0;

        // Calculate total savings (all time)
        const totalSavings = purchases.reduce((s, p) => s + (p.economiesCourse || 0), 0);

        return { totalSpendMonth, visitCount, avgBasket, totalSavings };
    }, [purchases]);
}

// ── Buy Again item type ──────────────────────────────────────────────────────

interface BuyAgainItem {
    idProduit: string;
    nomProduit: string;
    prixUnitaire: number;
    categorie: string;
}

function useBuyAgainItems(purchases: PurchaseRecord[]): BuyAgainItem[] {
    return useMemo(() => {
        const seen = new Set<string>();
        const items: BuyAgainItem[] = [];

        for (const purchase of purchases) {
            for (const item of purchase.items) {
                if (!seen.has(item.idProduit)) {
                    seen.add(item.idProduit);
                    items.push({
                        idProduit: item.idProduit,
                        nomProduit: item.nomProduit,
                        prixUnitaire: item.prixUnitaire,
                        categorie: item.categorie,
                    });
                }
            }
            if (items.length >= 15) break;
        }

        return items;
    }, [purchases]);
}

// ── Buy Again Chip ───────────────────────────────────────────────────────────

function BuyAgainChip({
    item,
    onAdd,
    theme,
}: {
    item: BuyAgainItem;
    onAdd: () => void;
    theme: any;
}) {
    return (
        <View
            style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: theme.card,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: theme.border,
                paddingLeft: 12,
                paddingRight: 4,
                paddingVertical: 4,
                marginRight: 8,
                gap: 8,
            }}
        >
            <View style={{ maxWidth: 100 }}>
                <Text
                    style={{ color: theme.ink, fontSize: 12, fontWeight: "700" }}
                    numberOfLines={1}
                >
                    {item.nomProduit}
                </Text>
                <Text
                    style={{
                        color: theme.brand,
                        fontSize: 11,
                        fontWeight: "800",
                        marginTop: 1,
                    }}
                >
                    {formatDA(item.prixUnitaire)}
                </Text>
            </View>
            <TouchableOpacity
                onPress={onAdd}
                style={{
                    backgroundColor: theme.brand,
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <Feather name="plus" size={14} color="#FFF" />
            </TouchableOpacity>
        </View>
    );
}

// ── Skeleton Loading State ───────────────────────────────────────────────────

function HistoriqueSkeleton({ theme }: { theme: any }) {
    return (
        <View style={{ padding: 16, paddingBottom: 120 }}>
            {/* Summary banner skeleton */}
            <View
                style={{
                    borderRadius: 16,
                    padding: 16,
                    backgroundColor: theme.card,
                    borderWidth: 1,
                    borderColor: theme.border,
                    flexDirection: "row",
                    justifyContent: "space-between",
                    marginBottom: 16,
                }}
            >
                {[1, 2, 3].map((i) => (
                    <View key={i} style={{ alignItems: "center", flex: 1, gap: 6 }}>
                        <Skeleton width={70} height={18} borderRadius={8} />
                        <Skeleton width={50} height={11} borderRadius={5} />
                    </View>
                ))}
            </View>

            {/* Buy again skeleton */}
            <View style={{ marginBottom: 16 }}>
                <Skeleton
                    width={100}
                    height={13}
                    borderRadius={6}
                    style={{ marginBottom: 10 }}
                />
                <View style={{ flexDirection: "row", gap: 8 }}>
                    {[1, 2, 3].map((i) => (
                        <Skeleton key={i} width={130} height={44} borderRadius={12} />
                    ))}
                </View>
            </View>

            {/* Tab switcher skeleton */}
            <Skeleton
                width="100%"
                height={44}
                borderRadius={12}
                style={{ marginBottom: 16 }}
            />

            {/* Purchase card skeletons */}
            {[1, 2, 3].map((i) => (
                <SkeletonPurchaseCard key={i} />
            ))}
        </View>
    );
}

// ── Main Screen ──────────────────────────────────────────────────────────────

export default function HistoriqueScreen() {
    const { t } = useTranslation();
    const { theme } = useTheme();
    const { addToCart } = useCart();
    const router = useRouter();
    const { purchases, isLoading, isRefreshing, refetch } = usePurchaseHistory();
    const [selected, setSelected] = useState<PurchaseRecord | null>(null);
    const [activeTab, setActiveTab] = useState<"achats" | "stats">("achats");

    const { totalSpendMonth, visitCount, avgBasket, totalSavings } = useSummaryStats(purchases);
    const buyAgainItems = useBuyAgainItems(purchases);

    const screenBg = theme.screen;
    const iconBg = theme.brandSoft;

    const handleBuyAgain = (item: BuyAgainItem) => {
        // Build a minimal Product shape for addToCart
        const product = mapBackendProduct({
            idProduit: item.idProduit,
            nomProduit: item.nomProduit,
            prixP: item.prixUnitaire,
            categorie: item.categorie,
        });
        addToCart(product);
        showToast("Ajoute au panier", item.nomProduit);
    };

    // ── Loading state with skeleton ─────────────────────────────────────────
    if (isLoading) {
        return (
            <SafeAreaView
                style={{ flex: 1, backgroundColor: screenBg }}
                edges={["top"]}
            >
                <Header title={t("history.title").toUpperCase()} />
                <HistoriqueSkeleton theme={theme} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: screenBg }}
            edges={["top"]}
        >
            <Header title={t("history.title").toUpperCase()} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={refetch}
                        tintColor={C.brand}
                        colors={[C.brand]}
                    />
                }
            >
                {/* ── Summary Banner ──────────────────────────────────────────── */}
                <LinearGradient
                    colors={[C.brandDeep, C.brand]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                        borderRadius: 16,
                        padding: 16,
                        flexDirection: "row",
                        justifyContent: "space-between",
                        marginBottom: 16,
                    }}
                >
                    {(
                        [
                            [formatDA(totalSpendMonth), t("history.thisMonth")],
                            [formatDA(totalSavings), "Économies"],
                            [String(visitCount), t("history.visits")],
                        ] as const
                    ).map(([n, l], i, arr) => (
                        <View
                            key={l}
                            style={{
                                flex: 1,
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            <View style={{ alignItems: "center", flex: 1 }}>
                                <Text
                                    style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "900" }}
                                >
                                    {n}
                                </Text>
                                <Text
                                    style={{
                                        color: "rgba(255,255,255,0.70)",
                                        fontSize: 11,
                                        marginTop: 2,
                                    }}
                                >
                                    {l}
                                </Text>
                            </View>
                            {i < arr.length - 1 && (
                                <View
                                    style={{
                                        width: 1,
                                        backgroundColor: "rgba(255,255,255,0.25)",
                                        alignSelf: "stretch",
                                    }}
                                />
                            )}
                        </View>
                    ))}
                </LinearGradient>

                {/* ── Buy Again Section ────────────────────────────────────────── */}
                {buyAgainItems.length > 0 && (
                    <View style={{ marginBottom: 16 }}>
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                                marginBottom: 10,
                            }}
                        >
                            <View
                                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                            >
                                <Feather name="rotate-ccw" size={13} color={theme.brand} />
                                <Text
                                    style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}
                                >
                                    Racheter
                                </Text>
                            </View>
                            <View
                                style={{
                                    backgroundColor: theme.brandSoft,
                                    paddingHorizontal: 8,
                                    paddingVertical: 3,
                                    borderRadius: 8,
                                }}
                            >
                                <Text
                                    style={{
                                        color: theme.brand,
                                        fontSize: 10,
                                        fontWeight: "700",
                                    }}
                                >
                                    {buyAgainItems.length} produit
                                    {buyAgainItems.length > 1 ? "s" : ""}
                                </Text>
                            </View>
                        </View>
                        <FlatList
                            data={buyAgainItems}
                            keyExtractor={(item) => item.idProduit}
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            renderItem={({ item }) => (
                                <BuyAgainChip
                                    item={item}
                                    theme={theme}
                                    onAdd={() => handleBuyAgain(item)}
                                />
                            )}
                        />
                    </View>
                )}

                {/* ── Tab switcher ─────────────────────────────────────────────── */}
                <View
                    style={{
                        flexDirection: "row",
                        backgroundColor: theme.card,
                        borderRadius: 12,
                        padding: 4,
                        marginBottom: 16,
                        borderWidth: 1,
                        borderColor: theme.border,
                    }}
                >
                    {(["achats", "stats"] as const).map((tab) => (
                        <TouchableOpacity
                            key={tab}
                            onPress={() => setActiveTab(tab)}
                            activeOpacity={0.7}
                            style={{
                                flex: 1,
                                paddingVertical: 10,
                                borderRadius: 10,
                                backgroundColor: activeTab === tab ? C.brand : "transparent",
                                alignItems: "center",
                            }}
                        >
                            <Text
                                style={{
                                    color: activeTab === tab ? "#FFFFFF" : theme.muted,
                                    fontSize: 13,
                                    fontWeight: "700",
                                }}
                            >
                                {tab === "achats" ? t("history.purchases") : t("history.stats")}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {activeTab === "achats" ? (
                    /* ── Purchase List ──────────────────────────────────────────── */
                    purchases.length === 0 ? (
                        <View
                            style={{
                                alignItems: "center",
                                paddingVertical: 48,
                                backgroundColor: theme.card,
                                borderRadius: 16,
                                borderWidth: 1,
                                borderColor: theme.border,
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
                                <Feather name="shopping-bag" size={48} color={theme.muted} />
                            </View>
                            <Text
                                style={{
                                    color: theme.ink,
                                    fontSize: 16,
                                    fontWeight: "700",
                                    marginTop: 4,
                                }}
                            >
                                {t("history.noPurchases")}
                            </Text>
                            <Text
                                style={{
                                    color: theme.muted,
                                    fontSize: 13,
                                    marginTop: 4,
                                    textAlign: "center",
                                    paddingHorizontal: 32,
                                }}
                            >
                                Vos achats apparaitront ici{"\n"}apres votre premiere commande.
                            </Text>
                            <TouchableOpacity
                                onPress={() => router.push("/(cart)/scanner" as any)}
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 8,
                                    backgroundColor: theme.brand,
                                    paddingHorizontal: 20,
                                    paddingVertical: 12,
                                    borderRadius: 14,
                                    marginTop: 20,
                                }}
                                activeOpacity={0.8}
                            >
                                <Feather name="camera" size={16} color="#FFF" />
                                <Text
                                    style={{ color: "#FFF", fontSize: 14, fontWeight: "800" }}
                                >
                                    Scanner un produit
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        purchases.map((p) => (
                            <View
                                key={p.idPanier}
                                style={{
                                    backgroundColor: theme.card,
                                    borderRadius: 16,
                                    borderWidth: 1,
                                    borderColor: theme.border,
                                    marginBottom: 12,
                                    overflow: "hidden",
                                }}
                            >
                                <View style={{ padding: 16 }}>
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: 6,
                                            marginBottom: 8,
                                        }}
                                    >
                                        <View
                                            style={{
                                                backgroundColor: iconBg,
                                                borderRadius: 8,
                                                alignSelf: "flex-start",
                                                paddingHorizontal: 8,
                                                paddingVertical: 3,
                                                flexDirection: "row",
                                                alignItems: "center",
                                                gap: 4,
                                            }}
                                        >
                                            <Feather
                                                name="check-circle"
                                                size={12}
                                                color={theme.brand}
                                            />
                                            <Text
                                                style={{
                                                    color: theme.brand,
                                                    fontSize: 11,
                                                    fontWeight: "700",
                                                }}
                                            >
                                                Complete
                                            </Text>
                                        </View>
                                        <View
                                            style={{
                                                backgroundColor: iconBg,
                                                borderRadius: 8,
                                                paddingHorizontal: 8,
                                                paddingVertical: 3,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    color: theme.muted,
                                                    fontSize: 10,
                                                    fontWeight: "600",
                                                }}
                                            >
                                                {paymentLabel(p.methodeDePaiement)}
                                            </Text>
                                        </View>
                                    </View>

                                    <View
                                        style={{ flexDirection: "row", alignItems: "flex-start" }}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={{
                                                    color: theme.ink,
                                                    fontSize: 14,
                                                    fontWeight: "800",
                                                }}
                                            >
                                                {shortRecu(p.numRecu)}
                                            </Text>
                                            <Text
                                                style={{
                                                    color: theme.muted,
                                                    fontSize: 12,
                                                    marginTop: 2,
                                                }}
                                            >
                                                {formatDate(p.date)} - {p.itemCount} article
                                                {p.itemCount > 1 ? "s" : ""}
                                            </Text>
                                        </View>
                                        <Text
                                            style={{
                                                color: theme.brand,
                                                fontSize: 16,
                                                fontWeight: "900",
                                            }}
                                        >
                                            {formatDA(p.total)}
                                        </Text>
                                    </View>
                                </View>

                                <TouchableOpacity
                                    onPress={() => setSelected(p)}
                                    activeOpacity={0.7}
                                    style={{
                                        borderTopWidth: 1,
                                        borderTopColor: theme.border,
                                        paddingHorizontal: 16,
                                        paddingVertical: 10,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "flex-end",
                                        gap: 4,
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: theme.brand,
                                            fontSize: 12,
                                            fontWeight: "700",
                                        }}
                                    >
                                        Voir le detail
                                    </Text>
                                    <Feather name="chevron-right" size={14} color={theme.brand} />
                                </TouchableOpacity>
                            </View>
                        ))
                    )
                ) : (
                    /* ── Stats Tab ──────────────────────────────────────────────── */
                    <View style={{ gap: 16 }}>
                        <WeeklyBarChart purchases={purchases} />
                        <CategoryPieChart purchases={purchases} />
                    </View>
                )}
            </ScrollView>

            {/* ── Receipt Detail Modal ──────────────────────────────────────── */}
            <ReceiptModal
                purchase={selected}
                onClose={() => setSelected(null)}
                theme={theme}
                iconBg={iconBg}
                screenBg={screenBg}
                onAddToCart={(item) => {
                    const product = mapBackendProduct({
                        idProduit: item.idProduit,
                        nomProduit: item.nomProduit,
                        prixP: item.prixUnitaire,
                        categorie: item.categorie,
                    });
                    addToCart(product);
                    showToast("Ajoute au panier", item.nomProduit);
                }}
                onAddAllToCart={(purchase) => {
                    purchase.items.forEach(item => {
                        const product = mapBackendProduct({
                            idProduit: item.idProduit,
                            nomProduit: item.nomProduit,
                            prixP: item.prixUnitaire,
                            categorie: item.categorie,
                        });
                        // Add each item multiple times based on quantity
                        for (let i = 0; i < item.qte; i++) {
                            addToCart(product);
                        }
                    });
                    showToast("Articles ajoutés", `${purchase.itemCount} articles ajoutés au panier.`);
                }}
            />
        </SafeAreaView>
    );
}

// ─── Receipt Modal Component ──────────────────────────────────────────────────

function ReceiptModal({
    purchase,
    onClose,
    theme,
    iconBg,
    screenBg,
}: {
    purchase: PurchaseRecord | null;
    onClose: () => void;
    theme: ReturnType<typeof useTheme>["theme"];
    iconBg: string;
    screenBg: string;
    onAddToCart: (item: any) => void;
    onAddAllToCart: (purchase: PurchaseRecord) => void;
}) {
    if (!purchase) return null;

    const CATEGORY_LABELS: Record<string, string> = {
        LAITIER: "Laitier",
        BOISSON: "Boisson",
        BOULANGERIE: "Boulangerie",
        EPICERIE: "Epicerie",
        FRUITS_LEGUMES: "Fruits & Leg.",
        VIANDE: "Viande",
        SURGELE: "Surgele",
        SNACK: "Snack",
    };

    return (
        <Modal
            visible
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={onClose}
        >
            <SafeAreaView
                style={{ flex: 1, backgroundColor: screenBg }}
                edges={["top"]}
            >
                {/* Header */}
                <LinearGradient
                    colors={[C.brandDeep, C.brand]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                        paddingHorizontal: 20,
                        paddingTop: 16,
                        paddingBottom: 16,
                        flexDirection: "row",
                        alignItems: "center",
                    }}
                >
                    <View style={{ flex: 1 }}>
                        <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800" }}>
                            Recu {shortRecu(purchase.numRecu)}
                        </Text>
                        <Text
                            style={{
                                color: "rgba(255,255,255,0.70)",
                                fontSize: 12,
                                marginTop: 2,
                            }}
                        >
                            {formatDate(purchase.date)} -{" "}
                            {paymentLabel(purchase.methodeDePaiement)}
                        </Text>
                    </View>
                    <TouchableOpacity
                        onPress={onClose}
                        style={{
                            backgroundColor: "rgba(255,255,255,0.18)",
                            borderRadius: 999,
                            width: 32,
                            height: 32,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <Feather name="x" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                </LinearGradient>

                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
                    {/* Item count summary */}
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                            marginBottom: 16,
                        }}
                    >
                        <Feather name="package" size={14} color={theme.muted} />
                        <Text
                            style={{ color: theme.muted, fontSize: 12, fontWeight: "600" }}
                        >
                            {purchase.itemCount} article{purchase.itemCount > 1 ? "s" : ""}
                        </Text>
                    </View>

                    {purchase.economiesCourse ? (
                        <View
                            style={{
                                backgroundColor: theme.brandSoft,
                                padding: 12,
                                borderRadius: 12,
                                marginBottom: 16,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 8,
                            }}
                        >
                            <Feather name="trending-down" size={16} color={theme.brand} />
                            <Text
                                style={{ color: theme.brand, fontSize: 13, fontWeight: "800" }}
                            >
                                Économies sur ce panier : {formatDA(purchase.economiesCourse)}
                            </Text>
                        </View>
                    ) : null}

                    {/* Line items */}
                    {purchase.items.map((item, idx) => (
                        <View
                            key={`${item.idProduit}-${idx}`}
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                paddingVertical: 12,
                                borderBottomWidth: 1,
                                borderBottomColor: theme.border,
                            }}
                        >
                            <View
                                style={{
                                    backgroundColor: iconBg,
                                    borderRadius: 8,
                                    paddingHorizontal: 8,
                                    paddingVertical: 3,
                                    marginRight: 12,
                                }}
                            >
                                <Text
                                    style={{
                                        color: theme.brand,
                                        fontSize: 12,
                                        fontWeight: "700",
                                    }}
                                >
                                    x{item.qte}
                                </Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text
                                    style={{ color: theme.ink, fontSize: 14, fontWeight: "600" }}
                                >
                                    {item.nomProduit}
                                </Text>
                                <Text
                                    style={{ color: theme.muted, fontSize: 10, marginTop: 2 }}
                                >
                                    {CATEGORY_LABELS[item.categorie] ?? item.categorie} -{" "}
                                    {formatDA(item.prixUnitaire)}/u
                                </Text>
                            </View>
                            <Text
                                style={{ color: theme.ink, fontSize: 14, fontWeight: "700" }}
                            >
                                {formatDA(item.qte * item.prixUnitaire)}
                            </Text>
                            <TouchableOpacity
                                onPress={() => onAddToCart(item)}
                                style={{
                                    marginLeft: 12,
                                    backgroundColor: theme.brandSoft,
                                    width: 28,
                                    height: 28,
                                    borderRadius: 8,
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Feather name="plus" size={14} color={theme.brand} />
                            </TouchableOpacity>
                        </View>
                    ))}

                    {/* Total */}
                    <LinearGradient
                        colors={[C.brandDeep, C.brand]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{
                            borderRadius: 16,
                            padding: 16,
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginTop: 16,
                        }}
                    >
                        <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>
                            Total
                        </Text>
                        <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "900" }}>
                            {formatDA(purchase.total)}
                        </Text>
                    </LinearGradient>

                    <TouchableOpacity
                        onPress={() => onAddAllToCart(purchase)}
                        style={{
                            backgroundColor: theme.brandSoft,
                            borderRadius: 16,
                            paddingVertical: 14,
                            alignItems: "center",
                            marginTop: 16,
                            flexDirection: "row",
                            justifyContent: "center",
                            gap: 8,
                            borderWidth: 1,
                            borderColor: theme.brand,
                        }}
                    >
                        <Feather name="shopping-cart" size={16} color={theme.brand} />
                        <Text
                            style={{
                                color: theme.brand,
                                fontWeight: "800",
                                fontSize: 14,
                            }}
                        >
                            Tout ajouter au panier
                        </Text>
                    </TouchableOpacity>
                </ScrollView>
            </SafeAreaView>
        </Modal>
    );
}
