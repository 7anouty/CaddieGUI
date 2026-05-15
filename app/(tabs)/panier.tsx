import { fideliteApi } from "@/src/api/fidelite";
import { paniersApi } from "@/src/api/paniers";
import { paymentsApi } from "@/src/api/payments";
import Header from "@/src/components/Header";
import { useAuth } from "@/src/context/AuthContext";
import { CartItem, useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { formatDA } from "@/src/utils/format";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image, Linking, Modal,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PanierScreen() {
    const { t } = useTranslation();
    const { theme } = useTheme();
    const { cart, panierId, totalItems, totalPrice, incrementItem, decrementItem, removeItem, clearCart } = useCart();
    const { points: clientPoints, client } = useAuth();
    const router = useRouter();

    // ── QR modal (cashier path) ───────────────────────────────────────────────
    const [qrModal, setQrModal] = React.useState(false);
    const [qrToken, setQrToken] = React.useState<string | null>(null);
    const [qrLoading, setQrLoading] = React.useState(false);

    // ── Payment modal ─────────────────────────────────────────────────────────
    const [payModal, setPayModal] = React.useState(false);
    const [payLoading, setPayLoading] = React.useState(false);

    // ── Points discount ───────────────────────────────────────────────────────
    const [pointsInput, setPointsInput] = React.useState("");
    const [discountApplied, setDiscountApplied] = React.useState<{
        discountPercent: number;
        remainingPoints: number;
        pointsSpent: number;
        discountedTotal: number;
    } | null>(null);
    const [applyingDiscount, setApplyingDiscount] = React.useState(false);

    const availablePoints = clientPoints ?? 0;

    // ── Fidelite summary ──────────────────────────────────────────────────────
    const [fideliteSummary, setFideliteSummary] = React.useState<{
        totalPoints: number;
        currentDiscount: number;
        nextTierPoints: number | null;
        pointsNeeded: number | null;
    } | null>(null);

    React.useEffect(() => {
        fideliteApi.getMySummary()
            .then((res: any) => setFideliteSummary(res))
            .catch(() => { });
    }, []);

    const displayTotal = discountApplied ? discountApplied.discountedTotal : totalPrice;

    // ── Apply points discount ─────────────────────────────────────────────────
    const handleApplyPoints = async () => {
        if (!panierId) {
            Alert.alert("Erreur", "Aucun panier actif.");
            return;
        }
        const pts = parseInt(pointsInput, 10);
        if (isNaN(pts) || pts <= 0) {
            Alert.alert("Erreur", "Entrez un nombre de points valide.");
            return;
        }
        if (pts > availablePoints) {
            Alert.alert("Erreur", `Vous n'avez que ${availablePoints} points.`);
            return;
        }
        setApplyingDiscount(true);
        try {
            const res: any = await fideliteApi.applyDiscount(panierId, pts);
            // res: { pointsSpent, discountPercent, remainingPoints }
            const discountPercent = res?.discountPercent ?? res?.data?.discountPercent ?? 0;
            const remainingPoints = res?.remainingPoints ?? res?.data?.remainingPoints ?? availablePoints - pts;
            const discountedTotal = totalPrice * (1 - discountPercent / 100);
            setDiscountApplied({
                discountPercent,
                remainingPoints,
                pointsSpent: pts,
                discountedTotal,
            });
            setPointsInput("");
            Alert.alert(
                "Remise appliquée !",
                `${discountPercent}% de réduction appliquée sur votre panier.`
            );
        } catch (err: any) {
            const msg = err?.response?.data?.message ?? "Impossible d'appliquer les points.";
            Alert.alert("Erreur", msg);
        } finally {
            setApplyingDiscount(false);
        }
    };

    const handleRemoveDiscount = () => {
        setDiscountApplied(null);
        setPointsInput("");
    };

    // ── QR cashier checkout ───────────────────────────────────────────────────
    const handleGenerateQr = async () => {
        if (!panierId) return;
        setQrLoading(true);
        setQrModal(true);
        try {
            const res = await paniersApi.getQrToken(panierId) as any;
            setQrToken(res?.data?.token ?? res?.token ?? null);
        } catch {
            setQrToken(null);
        } finally {
            setQrLoading(false);
        }
    };

    // ── Chargily online payment ───────────────────────────────────────────────
    const handleOnlinePayment = async () => {
        if (!panierId) {
            Alert.alert("Erreur", "Aucun panier actif.");
            return;
        }
        if (cart.length === 0) return;
        setPayLoading(true);
        try {
            const res: any = await paymentsApi.checkout(panierId);
            const checkoutUrl: string | undefined =
                res?.checkoutUrl ?? res?.data?.checkoutUrl;
            if (checkoutUrl) {
                setPayModal(false);
                await Linking.openURL(checkoutUrl);
            } else {
                Alert.alert("Erreur", "Aucune URL de paiement reçue. Réessayez.");
            }
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ??
                "Impossible de créer la session de paiement.";
            Alert.alert("Erreur", msg);
        } finally {
            setPayLoading(false);
        }
    };

    // ── Direct checkout (cashier-style) ──────────────────────────────────────
    const handleDirectCheckout = async () => {
        if (!panierId) return;
        setPayLoading(true);
        try {
            await paniersApi.checkoutPanier(panierId);
            clearCart();
            Alert.alert("Commande confirmée !", "Votre commande a été validée.", [
                { text: "OK", onPress: () => router.push("/(tabs)/" as any) },
            ]);
        } catch (err: any) {
            const msg = err?.response?.data?.message ?? "Erreur lors du checkout.";
            Alert.alert("Erreur", msg);
        } finally {
            setPayLoading(false);
        }
    };

    // ── Proceed button opens payment choice modal ─────────────────────────────
    const handleProceedToCheckout = () => {
        if (cart.length === 0) return;
        setPayModal(true);
    };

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
                        onPress={() => router.push("/(tabs)/" as any)}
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
                        contentContainerStyle={styles.listContent}
                        ListFooterComponent={
                            /* ── Points discount section ── */
                            <View style={{
                                backgroundColor: theme.card,
                                borderRadius: 20,
                                borderWidth: 1,
                                borderColor: theme.border,
                                padding: 16,
                                marginTop: 8,
                                gap: 12,
                            }}>
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                    <Feather name="star" size={16} color={theme.brand} />
                                    <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 15 }}>
                                        Points de fidélité
                                    </Text>
                                    <View style={{
                                        marginLeft: "auto",
                                        backgroundColor: theme.brandSoft,
                                        borderRadius: 12,
                                        paddingHorizontal: 10,
                                        paddingVertical: 4,
                                    }}>
                                        <Text style={{ color: theme.brand, fontWeight: "900", fontSize: 13 }}>
                                            {availablePoints} pts
                                        </Text>
                                    </View>
                                </View>

                                {fideliteSummary && fideliteSummary.currentDiscount > 0 && (
                                    <Text style={{ color: theme.muted, fontSize: 12 }}>
                                        Palier actuel : {fideliteSummary.currentDiscount}% de remise
                                        {fideliteSummary.pointsNeeded != null
                                            ? ` · encore ${fideliteSummary.pointsNeeded} pts pour le prochain`
                                            : ""}
                                    </Text>
                                )}

                                {discountApplied ? (
                                    <View style={{
                                        backgroundColor: theme.brandSoft,
                                        borderRadius: 12,
                                        padding: 12,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                    }}>
                                        <View>
                                            <Text style={{ color: theme.brand, fontWeight: "800", fontSize: 14 }}>
                                                -{discountApplied.discountPercent}% appliqué
                                            </Text>
                                            <Text style={{ color: theme.muted, fontSize: 12 }}>
                                                {discountApplied.pointsSpent} pts utilisés
                                            </Text>
                                        </View>
                                        <TouchableOpacity onPress={handleRemoveDiscount}>
                                            <Feather name="x-circle" size={20} color={theme.danger} />
                                        </TouchableOpacity>
                                    </View>
                                ) : availablePoints >= 10000 ? (
                                    <View style={{ flexDirection: "row", gap: 8 }}>
                                        <TextInput
                                            style={{
                                                flex: 1,
                                                backgroundColor: theme.screen,
                                                borderRadius: 12,
                                                borderWidth: 1,
                                                borderColor: theme.border,
                                                paddingHorizontal: 14,
                                                paddingVertical: 10,
                                                color: theme.ink,
                                                fontSize: 14,
                                            }}
                                            value={pointsInput}
                                            onChangeText={setPointsInput}
                                            placeholder={`10000 – ${availablePoints} pts`}
                                            placeholderTextColor={theme.muted}
                                            keyboardType="number-pad"
                                        />
                                        <TouchableOpacity
                                            onPress={handleApplyPoints}
                                            disabled={applyingDiscount}
                                            style={{
                                                backgroundColor: theme.brand,
                                                borderRadius: 12,
                                                paddingHorizontal: 16,
                                                alignItems: "center",
                                                justifyContent: "center",
                                                opacity: applyingDiscount ? 0.6 : 1,
                                            }}
                                        >
                                            {applyingDiscount
                                                ? <ActivityIndicator size="small" color="#fff" />
                                                : <Text style={{ color: "#fff", fontWeight: "800", fontSize: 13 }}>Appliquer</Text>
                                            }
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <Text style={{ color: theme.muted, fontSize: 12 }}>
                                        Il vous faut 10 000 pts pour débloquer une remise.
                                    </Text>
                                )}
                            </View>
                        }
                    />

                    <View style={[styles.footer, { backgroundColor: theme.card, borderTopColor: theme.border, shadowColor: theme.ink }]}>
                        {discountApplied && (
                            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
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
                            style={[styles.checkoutBtn, { backgroundColor: theme.brand }]}
                        >
                            <Text style={styles.checkoutBtnText}>Passer à la caisse</Text>
                            <Feather name="arrow-right" size={20} color="#FFF" />
                        </TouchableOpacity>
                    </View>
                </>
            )}

            {/* ── QR Code Modal (cashier path) ── */}
            <Modal visible={qrModal} transparent animationType="fade" onRequestClose={() => setQrModal(false)}>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", padding: 32 }}>
                    <View style={{ backgroundColor: theme.card, borderRadius: 28, padding: 32, alignItems: "center", width: "100%", maxWidth: 380, gap: 20 }}>
                        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: "900", textAlign: "center" }}>
                            Montrez ce QR au caissier
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 14, textAlign: "center", lineHeight: 20 }}>
                            Le caissier va scanner ce code pour récupérer votre panier automatiquement.
                        </Text>
                        <View style={{ padding: 16, backgroundColor: "#fff", borderRadius: 16 }}>
                            {qrLoading ? (
                                <ActivityIndicator size="large" color={theme.brand} style={{ width: 200, height: 200 }} />
                            ) : qrToken ? (
                                <QRCode value={qrToken} size={200} />
                            ) : (
                                <View style={{ width: 200, height: 200, alignItems: "center", justifyContent: "center" }}>
                                    <Text style={{ color: theme.danger, textAlign: "center", fontWeight: "700" }}>
                                        Erreur de génération. Réessayez.
                                    </Text>
                                </View>
                            )}
                        </View>
                        <Text style={{ color: theme.muted, fontSize: 12, textAlign: "center" }}>Ce code expire dans 15 minutes</Text>
                        <TouchableOpacity
                            onPress={() => { setQrModal(false); setQrToken(null); }}
                            style={{ backgroundColor: theme.brandSoft, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 32 }}
                        >
                            <Text style={{ color: theme.brand, fontWeight: "800", fontSize: 16 }}>Fermer</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* ── Payment Choice Modal ── */}
            <Modal visible={payModal} transparent animationType="slide" onRequestClose={() => setPayModal(false)}>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" }}>
                    <View style={{
                        backgroundColor: theme.screen,
                        borderTopLeftRadius: 28,
                        borderTopRightRadius: 28,
                        padding: 24,
                        paddingBottom: 40,
                        gap: 14,
                    }}>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                            <Text style={{ color: theme.ink, fontSize: 20, fontWeight: "900" }}>
                                Choisir le paiement
                            </Text>
                            <TouchableOpacity onPress={() => setPayModal(false)}>
                                <Feather name="x" size={22} color={theme.muted} />
                            </TouchableOpacity>
                        </View>

                        <Text style={{ color: theme.muted, fontSize: 13 }}>
                            Total : <Text style={{ color: theme.brand, fontWeight: "900" }}>{formatDA(displayTotal)}</Text>
                            {discountApplied ? `  (−${discountApplied.discountPercent}%)` : ""}
                        </Text>

                        {/* Online payment via Chargily */}
                        <TouchableOpacity
                            onPress={handleOnlinePayment}
                            disabled={payLoading}
                            style={{
                                backgroundColor: theme.brand,
                                borderRadius: 16,
                                paddingVertical: 16,
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 10,
                                opacity: payLoading ? 0.6 : 1,
                            }}
                        >
                            {payLoading
                                ? <ActivityIndicator size="small" color="#fff" />
                                : <>
                                    <Feather name="credit-card" size={18} color="#fff" />
                                    <Text style={{ color: "#fff", fontWeight: "900", fontSize: 15 }}>
                                        Payer en ligne (Chargily)
                                    </Text>
                                </>
                            }
                        </TouchableOpacity>

                        {/* QR for cashier */}
                        <TouchableOpacity
                            onPress={() => { setPayModal(false); handleGenerateQr(); }}
                            style={{
                                backgroundColor: theme.brandSoft,
                                borderRadius: 16,
                                paddingVertical: 16,
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 10,
                                borderWidth: 1,
                                borderColor: theme.border,
                            }}
                        >
                            <Feather name="maximize" size={18} color={theme.brand} />
                            <Text style={{ color: theme.brand, fontWeight: "900", fontSize: 15 }}>
                                QR Code — payer à la caisse
                            </Text>
                        </TouchableOpacity>

                        {/* Direct checkout (self-checkout without external payment) */}
                        <TouchableOpacity
                            onPress={() => { setPayModal(false); handleDirectCheckout(); }}
                            disabled={payLoading}
                            style={{
                                borderRadius: 16,
                                paddingVertical: 14,
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 10,
                            }}
                        >
                            <Feather name="check-circle" size={16} color={theme.muted} />
                            <Text style={{ color: theme.muted, fontWeight: "700", fontSize: 14 }}>
                                Confirmer sans paiement en ligne
                            </Text>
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
    footer: { padding: 20, paddingBottom: 100, borderTopWidth: 1, shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 20 },
    footerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
    totalLabel: { fontSize: 14, fontWeight: "600" },
    totalValue: { fontSize: 24, fontWeight: "900" },
    checkoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16, borderRadius: 18, gap: 12 },
    checkoutBtnText: { color: "#FFF", fontSize: 18, fontWeight: "900" },
});