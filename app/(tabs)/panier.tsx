import { fideliteApi } from "@/src/api/fidelite";
import { paniersApi } from "@/src/api/paniers";
import { recusApi } from "@/src/api/recus";
import Header from "@/src/components/Header";
import { useAuth } from "@/src/context/AuthContext";
import { CartItem, useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { formatDA } from "@/src/utils/format";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image, Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

const DISCOUNT_TIERS = [
    { label: "5%", percent: 5, points: 10000 },
    { label: "10%", percent: 10, points: 20000 },
    { label: "20%", percent: 20, points: 40000 },
    { label: "30%", percent: 30, points: 60000 },
];

type ReceiptSummary = {
    idRecu: string;
    numRecu: string;
    prix_total: number;
    methodeDePaiement?: string;
    dateR?: string;
    reduction_totale?: number;
};

export default function PanierScreen() {
    const { t } = useTranslation();
    const { theme } = useTheme();
    const { cart, panierId, totalItems, totalPrice, incrementItem, decrementItem, removeItem, clearCart } = useCart();
    const { points: clientPoints } = useAuth();
    const router = useRouter();
    const { isTablet } = useDeviceType();
    // ── QR modal ──────────────────────────────────────────────────────────────
    const [qrModal, setQrModal] = React.useState(false);
    const [qrToken, setQrToken] = React.useState<string | null>(null);
    const [qrLoading, setQrLoading] = React.useState(false);

    // ── Chargily loading ──────────────────────────────────────────────────────
    const [chargilyLoading, setChargilyLoading] = React.useState(false);

    // ── Polling ref ───────────────────────────────────────────────────────────
    const pollRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

    // ── Discount (cart-style) ─────────────────────────────────────────────────
    const [showDiscounts, setShowDiscounts] = React.useState(false);
    const [appliedDiscount, setAppliedDiscount] = React.useState(0);
    const [loadingDiscount, setLoadingDiscount] = React.useState<number | null>(null);

    const availablePoints = clientPoints ?? 0;
    const displayTotal = appliedDiscount > 0
        ? totalPrice * (1 - appliedDiscount / 100)
        : totalPrice;

    const getReceiptSummary = React.useCallback(async (pid: string): Promise<ReceiptSummary> => {
        const shallow: any = await paniersApi.getRecu(pid);
        const idRecu: string | undefined = shallow?.idRecu ?? shallow?.data?.idRecu;

        if (!idRecu) {
            throw new Error("Aucun recu n'a ete genere pour ce panier.");
        }

        const full: any = await recusApi.getById(idRecu);

        return {
            idRecu,
            numRecu: full?.numRecu ?? shallow?.numRecu ?? `REC-${Date.now()}`,
            prix_total: Number(full?.prix_total ?? shallow?.prix_total ?? displayTotal ?? 0),
            methodeDePaiement: full?.methodeDePaiement ?? shallow?.methodeDePaiement,
            dateR: full?.dateR ?? shallow?.dateR ?? new Date().toISOString(),
            reduction_totale: Number(
                full?.reduction_totale ??
                shallow?.reduction_totale ??
                Math.max(0, totalPrice - displayTotal)
            ),
        };
    }, [displayTotal, totalPrice]);

    // Cleanup polling on unmount
    React.useEffect(() => {
        return () => { if (pollRef.current) clearInterval(pollRef.current); };
    }, []);

    // ── Apply tier discount ───────────────────────────────────────────────────
    const handleApplyDiscount = async (percent: number) => {
        if (appliedDiscount === percent) { setAppliedDiscount(0); return; }
        if (!panierId) return;
        const tier = DISCOUNT_TIERS.find(d => d.percent === percent);
        if (!tier) return;
        setLoadingDiscount(percent);
        try {
            await fideliteApi.applyDiscount(panierId, tier.points);
            setAppliedDiscount(percent);
            setShowDiscounts(false);
        } catch (err: any) {
            const msg = err?.response?.data?.message ?? "Impossible d'appliquer la remise.";
            if (msg !== "Not enough points") Alert.alert("Erreur", msg);
        } finally {
            setLoadingDiscount(null);
        }
    };

    // ── Polling for cashier validation ────────────────────────────────────────
    const startPollingForCheckout = (pid: string) => {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = setInterval(async () => {
            try {
                const res = await paniersApi.getById(pid) as any;
                const data = res?.data ?? res;
                if (data?.status === "CHECKED_OUT") {
                    if (pollRef.current) clearInterval(pollRef.current);
                    pollRef.current = null;
                    setQrModal(false);
                    setQrToken(null);
                    setChargilyLoading(true);
                    try {
                        const receipt = await getReceiptSummary(pid);
                        await clearCart();

                        router.replace({
                            pathname: "/(tabs)/checkout-success" as any,
                            params: {
                                idRecu: receipt.idRecu,
                                numRecu: receipt.numRecu,
                                total: String(receipt.prix_total),
                                savings: String(Math.max(0, receipt.reduction_totale ?? 0)),
                                method: receipt.methodeDePaiement ?? "WALLET",
                                date: receipt.dateR ?? new Date().toISOString(),
                            },
                        });
                    } catch (err: any) {
                        Alert.alert("Erreur", err?.response?.data?.message ?? "Impossible de finaliser le checkout.");
                    } finally {
                        setChargilyLoading(false);
                    }
                }
            } catch { /* keep polling */ }
        }, 3000);
    };

    // ── QR generation ─────────────────────────────────────────────────────────
    const handleGenerateQr = async () => {
    if (!panierId) {
        Alert.alert("Erreur", "Aucun panier actif.");
        return;
    }
    setQrLoading(true);
    setQrModal(true);
    try {
        const res = await paniersApi.getQrToken(panierId) as any;
        const token = res?.token ?? null;
        setQrToken(token);
        if (token) startPollingForCheckout(panierId);
    } catch (err: any) {
        console.error("Error generating QR:", err);
        Alert.alert("Erreur", err?.response?.data?.message ?? "Erreur lors de la génération du QR");
        setQrToken(null);
    } finally {
        setQrLoading(false);
    }
};


    const handleCloseQrModal = () => {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = null;
        setQrModal(false);
        setQrToken(null);
    };

    // ── CHANGE: QR flow only runs on phone (isTablet === false) ──────────────
    const handleProceedToCheckout = () => {
        if (cart.length === 0) return;
        if (!isTablet) {
            handleGenerateQr();
        }
    };

    // ── Render item ───────────────────────────────────────────────────────────
    const renderItem = ({ item }: { item: CartItem }) => {
        const { product, qty, weight, offre } = item;
        if (!product && !offre) return null;
        const name = product?.name ?? offre?.titre ?? "Article";
        const image = product?.image ?? offre?.image;
        const price = product?.price ?? offre?.prixTotal ?? 0;
        const linePrice = weight ? price * weight : price * qty;

        return (
            <View style={[styles.itemCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                {image ? (
                    <Image source={{ uri: image }} style={styles.itemImage} />
                ) : (
                    <View style={[styles.itemImage, { alignItems: "center", justifyContent: "center", backgroundColor: theme.brandSoft }]}>
                        <Feather name={offre ? "gift" : "package"} size={24} color={theme.brand} />
                    </View>
                )}
                <View style={styles.itemInfo}>
                    <Text style={[styles.itemName, { color: theme.ink }]} numberOfLines={2}>{name}</Text>
                    {weight ? (
                        <Text style={[styles.itemWeight, { color: theme.muted }]}>
                            {weight.toFixed(3)} kg × {formatDA(price)}/kg
                        </Text>
                    ) : (
                        <Text style={[styles.itemPrice, { color: theme.brand }]}>{formatDA(price)}</Text>
                    )}
                    <Text style={[styles.linePrice, { color: theme.brand }]}>{formatDA(linePrice)}</Text>
                </View>
                <View style={styles.quantityContainer}>
                    <TouchableOpacity
                        onPress={() => decrementItem(product?.id ?? `offer-${offre?.idOffre}`)}
                        style={[styles.qtyBtn, { backgroundColor: theme.brandSoft }]}
                    >
                        <Feather name="minus" size={16} color={theme.brand} />
                    </TouchableOpacity>
                    <Text style={[styles.qtyText, { color: theme.ink }]}>
                        {weight ? `${weight.toFixed(2)}kg` : qty}
                    </Text>
                    <TouchableOpacity
                        onPress={() => incrementItem(product?.id ?? `offer-${offre?.idOffre}`)}
                        style={[styles.qtyBtn, { backgroundColor: theme.brandSoft }]}
                        disabled={!!weight}
                    >
                        <Feather name="plus" size={16} color={weight ? theme.muted : theme.brand} />
                    </TouchableOpacity>
                </View>
                <TouchableOpacity
                    onPress={() => removeItem(product?.id ?? (offre?.idOffre as string))}
                    style={styles.removeBtn}
                >
                    <Feather name="trash-2" size={18} color={theme.danger} />
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.screen }} edges={["top"]}>
            <Header title={t("cart.myCart").toUpperCase()} />

            {cart.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <View style={[styles.emptyIconContainer, { backgroundColor: theme.brandSoft }]}>
                        <Feather name="shopping-cart" size={64} color={theme.brand} />
                    </View>
                    <Text style={[styles.emptyTitle, { color: theme.ink }]}>Votre panier est vide</Text>
                    <Text style={[styles.emptySubtitle, { color: theme.muted }]}>Découvrez nos produits et ajoutez-les ici !</Text>
                    <TouchableOpacity
                        onPress={() => router.push("/(tabs)/search" as any)}
                        style={[styles.shopBtn, { backgroundColor: theme.brand }]}
                    >
                        <Text style={styles.shopBtnText}>Continuer mes achats</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <>
                    <FlatList
                        data={cart}
                        renderItem={renderItem}
                        keyExtractor={(item, index) => item.product?.id ?? item.offre?.idOffre ?? `item-${index}`}
                        contentContainerStyle={[styles.listContent, { paddingBottom: 180 }]}
                        ListFooterComponent={
                            <View style={[styles.discountCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setShowDiscounts(p => !p)}
                                    style={[styles.discountToggle, { backgroundColor: theme.brandSoft, borderColor: theme.border }]}
                                >
                                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                                        <Feather name="star" size={15} color={theme.brand} />
                                        <Text style={{ color: theme.brand, fontWeight: "800", fontSize: 14 }}>
                                            Remise fidélité
                                        </Text>
                                        {appliedDiscount > 0 && (
                                            <View style={[styles.activeBadge, { backgroundColor: "#22c55e" }]}>
                                                <Text style={{ color: "#fff", fontSize: 11, fontWeight: "900" }}>
                                                    -{appliedDiscount}%
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                        <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700" }}>
                                            {availablePoints.toLocaleString()} pts
                                        </Text>
                                        <Feather
                                            name={showDiscounts ? "chevron-up" : "chevron-down"}
                                            size={16}
                                            color={theme.brand}
                                        />
                                    </View>
                                </TouchableOpacity>

                                {showDiscounts && (
                                    <View style={styles.tiersRow}>
                                        {DISCOUNT_TIERS.map((d) => {
                                            const isActive = appliedDiscount === d.percent;
                                            const isLoading = loadingDiscount === d.percent;
                                            const canAfford = availablePoints >= d.points;
                                            return (
                                                <TouchableOpacity
                                                    key={d.percent}
                                                    disabled={loadingDiscount !== null || !canAfford}
                                                    onPress={() => handleApplyDiscount(d.percent)}
                                                    style={[
                                                        styles.tierPill,
                                                        {
                                                            backgroundColor: isActive ? "#22c55e" : theme.card,
                                                            borderColor: isActive ? "#16a34a" : theme.border,
                                                            opacity: (!canAfford && !isActive) ? 0.38 : (loadingDiscount !== null && !isLoading) ? 0.5 : 1,
                                                        },
                                                    ]}
                                                >
                                                    <Text style={{ color: isActive ? "#fff" : theme.ink, fontWeight: "800", fontSize: 15 }}>
                                                        {isLoading ? "..." : d.label}
                                                    </Text>
                                                    <Text style={{ color: isActive ? "rgba(255,255,255,0.75)" : theme.muted, fontSize: 10, fontWeight: "600", marginTop: 2 }}>
                                                        {(d.points / 1000).toFixed(0)}k pts
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                )}
                            </View>
                        }
                    />

                    {/* Footer */}
                    <View style={[styles.footer, { backgroundColor: theme.card, borderTopColor: theme.border, shadowColor: theme.ink }]}>
                        {appliedDiscount > 0 && (
                            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                                <Text style={{ color: theme.muted, fontSize: 13 }}>Sous-total</Text>
                                <Text style={{ color: theme.muted, fontSize: 13, textDecorationLine: "line-through" }}>
                                    {formatDA(totalPrice)}
                                </Text>
                            </View>
                        )}
                        <View style={styles.footerRow}>
                            <Text style={[styles.totalLabel, { color: theme.muted }]}>
                                Total ({totalItems} article{totalItems > 1 ? "s" : ""})
                            </Text>
                            <Text style={[styles.totalValue, { color: theme.brand }]}>
                                {formatDA(displayTotal)}
                            </Text>
                        </View>

                        <TouchableOpacity
                            onPress={handleProceedToCheckout}
                            disabled={chargilyLoading}
                            style={[styles.checkoutBtn, { backgroundColor: theme.brand, opacity: chargilyLoading ? 0.6 : 1 }]}
                        >
                            {chargilyLoading ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <>
                                    <Feather name="maximize" size={20} color="#FFF" />
                                    <Text style={styles.checkoutBtnText}>Passer à la caisse</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                </>
            )}

            {/* ── QR Code Modal ── */}
            <Modal visible={qrModal} transparent animationType="fade" onRequestClose={handleCloseQrModal}>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", padding: 24 }}>
                    <View style={{ backgroundColor: theme.card, borderRadius: 28, padding: 28, alignItems: "center", width: "100%", maxWidth: 360, gap: 18 }}>
                        <Text style={{ color: theme.ink, fontSize: 18, fontWeight: "900", textAlign: "center" }}>
                            Montrez ce QR au caissier
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 13, textAlign: "center", lineHeight: 20 }}>
                            Une fois valide par le caissier, le montant sera debite de votre portefeuille local.
                        </Text>
                        <View style={{ padding: 14, backgroundColor: "#fff", borderRadius: 16 }}>
                            {qrLoading ? (
                                <ActivityIndicator size="large" color={theme.brand} style={{ width: 180, height: 180 }} />
                            ) : qrToken ? (
                                <QRCode value={qrToken} size={180} />
                            ) : (
                                <View style={{ width: 180, height: 180, alignItems: "center", justifyContent: "center" }}>
                                    <Text style={{ color: theme.danger, textAlign: "center", fontWeight: "700" }}>
                                        Erreur de génération. Réessayez.
                                    </Text>
                                </View>
                            )}
                        </View>

                        {qrToken && !qrLoading && (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                <ActivityIndicator size="small" color={theme.brand} />
                                <Text style={{ color: theme.muted, fontSize: 13 }}>
                                    En attente de validation…
                                </Text>
                            </View>
                        )}

                        <Text style={{ color: theme.muted, fontSize: 11, textAlign: "center" }}>
                            Ce code expire dans 15 minutes
                        </Text>
                        <TouchableOpacity
                            onPress={handleCloseQrModal}
                            style={{ backgroundColor: theme.brandSoft, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 28 }}
                        >
                            <Text style={{ color: theme.brand, fontWeight: "800", fontSize: 15 }}>Annuler</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    listContent: { padding: 16, paddingBottom: 24 },
    itemCard: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
    itemImage: { width: 60, height: 60, borderRadius: 12, backgroundColor: "#f0f0f0" },
    itemInfo: { flex: 1, marginLeft: 12 },
    itemName: { fontSize: 14, fontWeight: "700" },
    itemPrice: { fontSize: 13, fontWeight: "700", marginTop: 2 },
    itemWeight: { fontSize: 12, marginTop: 2 },
    linePrice: { fontSize: 14, fontWeight: "900", marginTop: 4 },
    quantityContainer: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 8 },
    qtyBtn: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    qtyText: { fontSize: 14, fontWeight: "800", minWidth: 24, textAlign: "center" },
    removeBtn: { padding: 8 },
    emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
    emptyIconContainer: { width: 120, height: 120, borderRadius: 60, alignItems: "center", justifyContent: "center", marginBottom: 24 },
    emptyTitle: { fontSize: 22, fontWeight: "900", textAlign: "center" },
    emptySubtitle: { fontSize: 16, textAlign: "center", marginTop: 8, lineHeight: 24 },
    shopBtn: { marginTop: 32, paddingHorizontal: 32, paddingVertical: 16, borderRadius: 16 },
    shopBtnText: { color: "#FFF", fontSize: 16, fontWeight: "800" },
    discountCard: { borderRadius: 16, borderWidth: 1, overflow: "hidden", marginTop: 8 },
    discountToggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 13, paddingHorizontal: 14 },
    activeBadge: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
    tiersRow: { flexDirection: "row", padding: 12, gap: 8 },
    tierPill: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
    footer: { padding: 16, paddingBottom: 90, borderTopWidth: 1, shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 20 },
    footerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
    totalLabel: { fontSize: 14, fontWeight: "600" },
    totalValue: { fontSize: 24, fontWeight: "900" },
    checkoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 15, borderRadius: 16, gap: 10 },
    checkoutBtnText: { color: "#FFF", fontSize: 17, fontWeight: "900" },
});


