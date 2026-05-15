import Header from "@/src/components/Header";
import { SkeletonRow } from "@/src/components/SkeletonLoader";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { productsApi } from "@/src/data/products";
import { CustomItem } from "@/src/services/shopping-list-store";

import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Modal,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Product, mapBackendProduct } from "../../src/data/products";
import {
    ShoppingItem,
    ShoppingList,
    useShoppingLists,
} from "../../src/hooks/useShoppingLists";

export default function ListesScreen() {
    const { t } = useTranslation();
    const { theme, isDark } = useTheme();
    const screenBg = theme.screen;
    const iconBg = theme.brandSoft;

    const {
        lists,
        loading,
        error,
        createList,
        deleteList,
        toggleItemChecked,
        reuseList,
        renameList,
        removeProductFromList,
        addProductToList,
        addCustomItem,
    } = useShoppingLists();

    const { addToCart } = useCart();

    // ── Product catalog ────────────────────────────────────────────────────────
    const [allProducts, setAllProducts] = useState<Product[]>([]);
    useEffect(() => {
        productsApi
            .getAll()
            .then((data: any) => {
                const mapped = (Array.isArray(data) ? data : []).map((p: any) =>
                    mapBackendProduct(p)
                );
                setAllProducts(mapped);
            })
            .catch(() => { });
    }, []);

    // ── CREATE form state ──────────────────────────────────────────────────────
    const [showForm, setShowForm] = useState(false);
    const [name, setName] = useState("");
    const [productQuery, setProductQuery] = useState("");
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [newItemQty, setNewItemQty] = useState("1");
    const [pendingProductIds, setPendingProductIds] = useState<string[]>([]);
    const [pendingCustomItems, setPendingCustomItems] = useState<CustomItem[]>([]);
    const [pendingItems, setPendingItems] = useState<
        { name: string; quantity: number; isCustom: boolean; productId?: string }[]
    >([]);

    const filteredProducts = productQuery.trim()
        ? allProducts.filter(
            (p) =>
                p.name.toLowerCase().includes(productQuery.toLowerCase()) ||
                p.id.toString().startsWith(productQuery.trim())
        )
        : [];

    // ── DETAIL / EDIT modal state ──────────────────────────────────────────────
    const [selectedList, setSelectedList] = useState<ShoppingList | null>(null);
    const [editMode, setEditMode] = useState(false);
    const [editName, setEditName] = useState("");
    const [editProductQuery, setEditProductQuery] = useState("");
    const [editSelectedProduct, setEditSelectedProduct] = useState<Product | null>(null);
    const [savingEdit, setSavingEdit] = useState(false);

    const filteredEditProducts = editProductQuery.trim()
        ? allProducts.filter((p) =>
            p.name.toLowerCase().includes(editProductQuery.toLowerCase())
        )
        : [];

    // Keep selectedList in sync with latest data
    useEffect(() => {
        if (selectedList) {
            const updated = lists.find((l) => l.idList === selectedList.idList);
            if (updated) setSelectedList(updated);
        }
    }, [lists]);

    // ── CREATE helpers ─────────────────────────────────────────────────────────
    const addPendingItem = () => {
        const nameToUse = selectedProduct ? selectedProduct.name : productQuery.trim();
        if (!nameToUse) return;
        const qty = parseInt(newItemQty, 10) || 1;

        if (selectedProduct) {
            setPendingProductIds((prev) => [...prev, selectedProduct.id]);
            setPendingItems((prev) => [
                ...prev,
                { name: selectedProduct.name, quantity: qty, isCustom: false, productId: selectedProduct.id },
            ]);
        } else {
            const key = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            setPendingCustomItems((prev) => [...prev, { key, name: nameToUse, quantity: qty }]);
            setPendingItems((prev) => [
                ...prev,
                { name: nameToUse, quantity: qty, isCustom: true },
            ]);
        }
        setProductQuery("");
        setSelectedProduct(null);
        setNewItemQty("1");
    };

    const handleCreate = async () => {
        if (!name.trim()) return;
        try {
            await createList(
                name.trim(),
                pendingProductIds.length ? pendingProductIds : undefined,
                pendingCustomItems.length ? pendingCustomItems : undefined
            );
            resetForm();
            console.log("Liste créée", name.trim());
        } catch (err: any) {
            Alert.alert("Erreur", err.message || "Impossible de créer la liste.");
        }
    };

    const resetForm = () => {
        setName("");
        setProductQuery("");
        setSelectedProduct(null);
        setNewItemQty("1");
        setPendingProductIds([]);
        setPendingCustomItems([]);
        setPendingItems([]);
        setShowForm(false);
    };

    // ── DELETE ─────────────────────────────────────────────────────────────────
    const confirmDelete = (idList: string) =>
        Alert.alert("Supprimer", "Supprimer cette liste ?", [
            { text: "Annuler", style: "cancel" },
            {
                text: "Supprimer",
                style: "destructive",
                onPress: () => {
                    deleteList(idList);
                    console.log("Liste supprimée");
                },
            },
        ]);

    // ── EDIT helpers ───────────────────────────────────────────────────────────
    const openEdit = () => {
        if (!selectedList) return;
        setEditName(selectedList.name);
        setEditProductQuery("");
        setEditSelectedProduct(null);
        setEditMode(true);
    };

    const handleSaveEdit = async () => {
        if (!selectedList) return;
        setSavingEdit(true);
        try {
            if (editName.trim() && editName.trim() !== selectedList.name) {
                await renameList(selectedList.idList, editName.trim());
                console.log("Liste renommée", editName.trim());
            }
            setEditMode(false);
        } catch (err: any) {
            Alert.alert("Erreur", err.message || "Impossible de sauvegarder les modifications.");
        } finally {
            setSavingEdit(false);
        }
    };

    const handleRemoveItem = async (item: ShoppingItem) => {
        if (!selectedList) return;
        try {
            if (item.isCustom) {
                // Custom items are local only — use addCustomItem toggle approach
                // Remove by getting custom items and filtering out
                const { getCustomItems, setCustomItems } = await import(
                    "@/src/services/shopping-list-store"
                );
                const current = await getCustomItems(selectedList.idList);
                await setCustomItems(
                    selectedList.idList,
                    current.filter((ci) => ci.key !== item.key)
                );
                console.log("Article supprimé");
                // Refresh via optimistic update
                setSelectedList((prev) =>
                    prev
                        ? { ...prev, items: prev.items.filter((i) => i.key !== item.key) }
                        : null
                );
            } else if (item.productId) {
                await removeProductFromList(selectedList.idList, item.productId);
                console.log("Produit retiré de la liste");
            }
        } catch {
            Alert.alert("Erreur", "Impossible de supprimer l'article.");
        }
    };

    const handleAddProductToList = async () => {
        if (!selectedList || !editSelectedProduct) return;
        try {
            await addProductToList(selectedList.idList, editSelectedProduct.id);
            console.log("Produit ajouté", editSelectedProduct.name);
            setEditProductQuery("");
            setEditSelectedProduct(null);
        } catch {
            Alert.alert("Erreur", "Impossible d'ajouter le produit.");
        }
    };

    const handleAddCustomToList = async () => {
        if (!selectedList || !editProductQuery.trim()) return;
        try {
            await addCustomItem(selectedList.idList, editProductQuery.trim(), 1);
            console.log("Article ajouté", editProductQuery.trim());
            setEditProductQuery("");
        } catch {
            Alert.alert("Erreur", "Impossible d'ajouter l'article.");
        }
    };

    // ── CART helpers ───────────────────────────────────────────────────────────
    const handleAddToCart = (item: ShoppingItem) => {
        if (item.isCustom || !item.productId) {
            console.log("Impossible", "C'est un article personnalisé.");
            return;
        }
        const product = allProducts.find((p) => p.id === item.productId);
        if (product) {
            addToCart(product, undefined, item.quantity);
            console.log("Ajouté au panier", product.name);
        } else {
            console.log("Produit non trouvé", item.name);
        }
    };

    const handleAddListToCart = (list: ShoppingList) => {
        const itemsToAdd = list.items.filter((it) => !it.isCustom && it.productId);
        if (itemsToAdd.length === 0) {
            console.log("Aucun produit", "La liste ne contient que des articles personnalisés.");
            return;
        }
        let added = 0;
        itemsToAdd.forEach((it) => {
            const product = allProducts.find((p) => p.id === it.productId);
            if (product) {
                addToCart(product, undefined, it.quantity);
                added++;
            }
        });
        if (added > 0) console.log("Liste ajoutée", `${added} produits ajoutés au panier.`);
    };

    const handleReuse = async (idList: string) => {
        try {
            await reuseList(idList);
            setSelectedList(null);
            console.log("Liste copiée", "Une nouvelle liste a été créée.");
        } catch {
            Alert.alert("Erreur", "Impossible de réutiliser la liste.");
        }
    };

    // ── Input field style helper ───────────────────────────────────────────────
    const inputStyle = {
        backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#F4F7F5",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.border,
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontSize: 14,
        color: theme.ink,
    } as const;

    // ── RENDER ─────────────────────────────────────────────────────────────────
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: screenBg }} edges={["top"]}>
            <Header title={t("lists.title").toUpperCase()} showBack={true} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
            >
                {/* New list button */}
                <TouchableOpacity
                    onPress={() => (showForm ? resetForm() : setShowForm(true))}
                    activeOpacity={0.85}
                    style={{
                        backgroundColor: theme.brand,
                        borderRadius: 16,
                        padding: 16,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                    }}
                >
                    <Feather name={showForm ? "x" : "plus"} size={18} color="#FFF" />
                    <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 14 }}>
                        {showForm ? t("common.cancel") : t("lists.newList")}
                    </Text>
                </TouchableOpacity>

                {/* ── Creation form ────────────────────────────────────────────── */}
                {showForm && (
                    <View
                        style={{
                            backgroundColor: theme.card,
                            borderRadius: 16,
                            borderWidth: 2,
                            borderColor: theme.brand,
                            padding: 16,
                            marginTop: 12,
                            gap: 10,
                        }}
                    >
                        <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "700" }}>
                            Nom de la liste
                        </Text>
                        <TextInput
                            style={inputStyle}
                            value={name}
                            onChangeText={setName}
                            placeholder="Ex: Courses du weekend..."
                            placeholderTextColor={theme.muted}
                            autoFocus
                            returnKeyType="done"
                        />

                        <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "700", marginTop: 4 }}>
                            Articles
                        </Text>

                        {pendingItems.length > 0 && (
                            <View style={{ gap: 4 }}>
                                {pendingItems.map((item, idx) => (
                                    <View
                                        key={idx}
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            paddingVertical: 4,
                                        }}
                                    >
                                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                            <Text style={{ color: theme.ink }}>{item.name}</Text>
                                            {item.isCustom && (
                                                <View
                                                    style={{
                                                        paddingHorizontal: 6,
                                                        paddingVertical: 2,
                                                        borderRadius: 6,
                                                        backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#F0F0F0",
                                                    }}
                                                >
                                                    <Text style={{ color: theme.muted, fontSize: 9, fontWeight: "700" }}>
                                                        PERSO
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                        <Text style={{ color: theme.muted }}>×{item.quantity}</Text>
                                    </View>
                                ))}
                            </View>
                        )}

                        <TextInput
                            style={inputStyle}
                            value={productQuery}
                            onChangeText={(text) => { setProductQuery(text); setSelectedProduct(null); }}
                            placeholder="Rechercher un produit ou saisir un article"
                            placeholderTextColor={theme.muted}
                        />

                        {productQuery.trim().length > 0 && !selectedProduct && filteredProducts.length > 0 && (
                            <View
                                style={{
                                    maxHeight: 180,
                                    borderRadius: 12,
                                    borderWidth: 1,
                                    borderColor: theme.border,
                                    backgroundColor: theme.card,
                                }}
                            >
                                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                                    {filteredProducts.slice(0, 8).map((product) => (
                                        <TouchableOpacity
                                            key={product.id}
                                            onPress={() => { setSelectedProduct(product); setProductQuery(product.name); }}
                                            style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}
                                        >
                                            <Text style={{ color: theme.ink, fontSize: 14 }}>{product.name}</Text>
                                            <Text style={{ color: theme.muted, fontSize: 12 }}>{product.unit}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                            <TextInput
                                style={[inputStyle, { flex: 1 }]}
                                value={newItemQty}
                                onChangeText={setNewItemQty}
                                placeholder="Qté"
                                placeholderTextColor={theme.muted}
                                keyboardType="number-pad"
                                returnKeyType="done"
                            />
                            <TouchableOpacity
                                onPress={addPendingItem}
                                disabled={!selectedProduct && !productQuery.trim()}
                                style={{
                                    backgroundColor: selectedProduct || productQuery.trim() ? theme.brand : theme.border,
                                    borderRadius: 12,
                                    padding: 12,
                                    justifyContent: "center",
                                }}
                            >
                                <Feather name="plus" size={18} color="#FFF" />
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                            onPress={handleCreate}
                            disabled={!name.trim()}
                            style={{
                                backgroundColor: name.trim() ? theme.brand : theme.border,
                                borderRadius: 12,
                                paddingVertical: 13,
                                alignItems: "center",
                            }}
                        >
                            <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 14 }}>
                                Créer la liste
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* ── Loading ──────────────────────────────────────────────────── */}
                {loading && (
                    <View style={{ marginTop: 12, gap: 10 }}>
                        {[1, 2, 3].map((i) => <SkeletonRow key={i} />)}
                    </View>
                )}

                {/* ── Error ────────────────────────────────────────────────────── */}
                {!loading && error && (
                    <View style={{ alignItems: "center", marginTop: 60 }}>
                        <View style={{ backgroundColor: iconBg, borderRadius: 999, padding: 24, marginBottom: 16 }}>
                            <Feather name="alert-circle" size={48} color={theme.danger} />
                        </View>
                        <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "700" }}>{error}</Text>
                    </View>
                )}

                {/* ── Empty ────────────────────────────────────────────────────── */}
                {!loading && !error && lists.length === 0 && (
                    <View style={{ alignItems: "center", marginTop: 80, paddingHorizontal: 40 }}>
                        <View style={{ backgroundColor: iconBg, borderRadius: 999, padding: 24, marginBottom: 16 }}>
                            <Feather name="clipboard" size={48} color={theme.muted} />
                        </View>
                        <Text style={{ color: theme.ink, fontSize: 18, fontWeight: "900", textAlign: "center" }}>
                            {t("lists.empty")}
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 14, marginTop: 8, textAlign: "center", lineHeight: 22 }}>
                            {t("lists.createFirst")}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setShowForm(true)}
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
                        >
                            <Feather name="plus" size={16} color="#FFF" />
                            <Text style={{ color: "#FFF", fontSize: 14, fontWeight: "800" }}>
                                {t("lists.newList")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* ── List cards ───────────────────────────────────────────────── */}
                {!loading && !error && lists.map((l) => {
                    const checkedCount = l.items.filter((i) => i.checked).length;
                    const totalCount = l.items.length;

                    return (
                        <TouchableOpacity
                            key={l.idList}
                            onPress={() => { setSelectedList(l); setEditMode(false); }}
                            activeOpacity={0.85}
                            style={{
                                backgroundColor: theme.card,
                                borderRadius: 16,
                                borderWidth: 1,
                                borderColor: theme.border,
                                padding: 16,
                                marginTop: 12,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 14,
                            }}
                        >
                            <View
                                style={{
                                    backgroundColor: iconBg,
                                    borderRadius: 12,
                                    width: 48,
                                    height: 48,
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Feather name="clipboard" size={22} color={theme.brand} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ color: theme.ink, fontSize: 15, fontWeight: "700" }}>
                                    {l.name}
                                </Text>
                                <Text style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}>
                                    {totalCount} article{totalCount !== 1 ? "s" : ""}
                                    {totalCount > 0 && checkedCount > 0 ? ` · ${checkedCount}/${totalCount} fait` : ""}
                                    {l.date ? ` · ${l.date}` : ""}
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={() => confirmDelete(l.idList)}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <Feather name="trash-2" size={18} color={theme.danger} />
                            </TouchableOpacity>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            {/* ══════════════ DETAIL / EDIT MODAL ══════════════════════════════ */}
            <Modal visible={!!selectedList} animationType="slide" transparent>
                <View
                    style={{
                        flex: 1,
                        backgroundColor: "rgba(0,0,0,0.55)",
                        justifyContent: "flex-end",
                    }}
                >
                    <View
                        style={{
                            backgroundColor: theme.screen,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            padding: 20,
                            maxHeight: "88%",
                            borderWidth: 1,
                            borderColor: theme.border,
                        }}
                    >
                        {/* ── Modal header ─────────────────────────────────────── */}
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                                marginBottom: 14,
                            }}
                        >
                            <View style={{ flex: 1 }}>
                                {editMode ? (
                                    <TextInput
                                        style={[inputStyle, { fontSize: 17, fontWeight: "700" }]}
                                        value={editName}
                                        onChangeText={setEditName}
                                        placeholder="Nom de la liste"
                                        placeholderTextColor={theme.muted}
                                        autoFocus
                                    />
                                ) : (
                                    <>
                                        <Text style={{ color: theme.ink, fontSize: 18, fontWeight: "900" }}>
                                            {selectedList?.name}
                                        </Text>
                                        <Text style={{ color: theme.muted, fontSize: 12, marginTop: 3 }}>
                                            {selectedList?.items.length ?? 0} article{(selectedList?.items.length ?? 0) !== 1 ? "s" : ""}
                                            {selectedList?.date ? ` · ${selectedList.date}` : ""}
                                        </Text>
                                    </>
                                )}
                            </View>

                            <View style={{ flexDirection: "row", gap: 8, marginLeft: 12 }}>
                                {/* Edit / Save toggle */}
                                <TouchableOpacity
                                    onPress={editMode ? handleSaveEdit : openEdit}
                                    style={{
                                        backgroundColor: editMode ? theme.brand : iconBg,
                                        padding: 8,
                                        borderRadius: 12,
                                        opacity: savingEdit ? 0.6 : 1,
                                    }}
                                    disabled={savingEdit}
                                >
                                    <Feather name={editMode ? "check" : "edit-2"} size={18} color={editMode ? "#FFF" : theme.brand} />
                                </TouchableOpacity>

                                {/* Cancel edit / Close modal */}
                                <Pressable
                                    onPress={() => {
                                        if (editMode) { setEditMode(false); }
                                        else { setSelectedList(null); }
                                    }}
                                    style={{ backgroundColor: iconBg, padding: 8, borderRadius: 12 }}
                                >
                                    <Feather name="x" size={18} color={theme.brand} />
                                </Pressable>
                            </View>
                        </View>

                        {/* ── Add product row (edit mode only) ─────────────────── */}
                        {editMode && (
                            <View style={{ marginBottom: 12, gap: 8 }}>
                                <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700" }}>
                                    AJOUTER UN ARTICLE
                                </Text>
                                <View style={{ flexDirection: "row", gap: 8 }}>
                                    <TextInput
                                        style={[inputStyle, { flex: 1 }]}
                                        value={editProductQuery}
                                        onChangeText={(t) => { setEditProductQuery(t); setEditSelectedProduct(null); }}
                                        placeholder="Rechercher ou saisir un article"
                                        placeholderTextColor={theme.muted}
                                    />
                                    <TouchableOpacity
                                        onPress={
                                            editSelectedProduct
                                                ? handleAddProductToList
                                                : handleAddCustomToList
                                        }
                                        disabled={!editProductQuery.trim()}
                                        style={{
                                            backgroundColor: editProductQuery.trim() ? theme.brand : theme.border,
                                            borderRadius: 12,
                                            padding: 11,
                                            justifyContent: "center",
                                        }}
                                    >
                                        <Feather name="plus" size={18} color="#FFF" />
                                    </TouchableOpacity>
                                </View>

                                {editProductQuery.trim().length > 0 && !editSelectedProduct && filteredEditProducts.length > 0 && (
                                    <View
                                        style={{
                                            maxHeight: 150,
                                            borderRadius: 12,
                                            borderWidth: 1,
                                            borderColor: theme.border,
                                            backgroundColor: theme.card,
                                        }}
                                    >
                                        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                                            {filteredEditProducts.slice(0, 6).map((p) => (
                                                <TouchableOpacity
                                                    key={p.id}
                                                    onPress={() => { setEditSelectedProduct(p); setEditProductQuery(p.name); }}
                                                    style={{ padding: 10, borderBottomWidth: 1, borderBottomColor: theme.border }}
                                                >
                                                    <Text style={{ color: theme.ink, fontSize: 13 }}>{p.name}</Text>
                                                </TouchableOpacity>
                                            ))}
                                        </ScrollView>
                                    </View>
                                )}
                            </View>
                        )}

                        {/* ── Items list ───────────────────────────────────────── */}
                        <ScrollView showsVerticalScrollIndicator={false} style={{ marginBottom: 12 }}>
                            {(selectedList?.items ?? []).map((item: ShoppingItem, idx: number) => (
                                <View
                                    key={item.key}
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        paddingVertical: 13,
                                        borderBottomWidth: idx < (selectedList?.items.length ?? 0) - 1 ? 1 : 0,
                                        borderBottomColor: theme.border,
                                        gap: 10,
                                    }}
                                >
                                    {/* Checkbox (only in view mode) */}
                                    {!editMode && (
                                        <TouchableOpacity
                                            onPress={() => selectedList && toggleItemChecked(selectedList.idList, item.key)}
                                            style={{
                                                width: 24,
                                                height: 24,
                                                borderRadius: 6,
                                                borderWidth: 2,
                                                borderColor: item.checked ? theme.brand : theme.border,
                                                backgroundColor: item.checked ? theme.brand : "transparent",
                                                alignItems: "center",
                                                justifyContent: "center",
                                            }}
                                        >
                                            {item.checked && <Feather name="check" size={13} color="#FFF" />}
                                        </TouchableOpacity>
                                    )}

                                    {/* Qty badge */}
                                    <View
                                        style={{
                                            width: 30,
                                            height: 30,
                                            borderRadius: 8,
                                            backgroundColor: iconBg,
                                            alignItems: "center",
                                            justifyContent: "center",
                                        }}
                                    >
                                        <Text style={{ color: theme.brand, fontWeight: "900", fontSize: 11 }}>
                                            {item.quantity}
                                        </Text>
                                    </View>

                                    {/* Name */}
                                    <Text
                                        style={{
                                            flex: 1,
                                            color: !editMode && item.checked ? theme.muted : theme.ink,
                                            fontSize: 15,
                                            fontWeight: "600",
                                            textDecorationLine: !editMode && item.checked ? "line-through" : "none",
                                        }}
                                    >
                                        {item.name}
                                    </Text>

                                    {/* Right actions */}
                                    {editMode ? (
                                        // Remove button (edit mode)
                                        <TouchableOpacity
                                            onPress={() => handleRemoveItem(item)}
                                            style={{
                                                backgroundColor: isDark ? "rgba(239,68,68,0.15)" : "rgba(239,68,68,0.08)",
                                                borderRadius: 8,
                                                padding: 6,
                                            }}
                                        >
                                            <Feather name="minus" size={16} color={theme.danger} />
                                        </TouchableOpacity>
                                    ) : (
                                        <>
                                            {/* Add to cart (view mode, catalog items only) */}
                                            {!item.isCustom && item.productId && (
                                                <TouchableOpacity
                                                    onPress={() => handleAddToCart(item)}
                                                    style={{
                                                        backgroundColor: iconBg,
                                                        width: 30,
                                                        height: 30,
                                                        borderRadius: 8,
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                    }}
                                                >
                                                    <Feather name="shopping-cart" size={14} color={theme.brand} />
                                                </TouchableOpacity>
                                            )}
                                            {/* Custom badge */}
                                            {item.isCustom && (
                                                <View
                                                    style={{
                                                        paddingHorizontal: 8,
                                                        paddingVertical: 3,
                                                        borderRadius: 8,
                                                        backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#F0F0F0",
                                                    }}
                                                >
                                                    <Text style={{ color: theme.muted, fontSize: 10, fontWeight: "700" }}>
                                                        PERSO
                                                    </Text>
                                                </View>
                                            )}
                                        </>
                                    )}
                                </View>
                            ))}
                        </ScrollView>

                        {/* ── Action buttons (view mode only) ──────────────────── */}
                        {!editMode && (
                            <View style={{ gap: 10 }}>
                                <TouchableOpacity
                                    onPress={() => selectedList && handleAddListToCart(selectedList)}
                                    style={{
                                        backgroundColor: theme.brand,
                                        borderRadius: 14,
                                        paddingVertical: 14,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 8,
                                    }}
                                >
                                    <Feather name="shopping-cart" size={16} color="#FFF" />
                                    <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 14 }}>
                                        Tout ajouter au panier
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => selectedList && handleReuse(selectedList.idList)}
                                    style={{
                                        backgroundColor: isDark ? "rgba(5,150,105,0.15)" : "rgba(5,150,105,0.08)",
                                        borderRadius: 14,
                                        paddingVertical: 14,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 8,
                                    }}
                                >
                                    <Feather name="copy" size={16} color={theme.brand} />
                                    <Text style={{ color: theme.brand, fontWeight: "800", fontSize: 14 }}>
                                        Dupliquer la liste
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}