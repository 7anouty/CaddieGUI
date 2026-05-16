/**
 * ShoppingListWidget
 *
 * A discrete, retractable checklist anchored to the bottom-right of the
 * product grid. Collapsed it shows a tiny pill with the pending count;
 * expanded it slides up a clean checklist — Amazon Fresh-style, but
 * adapted to portrait-phone constraints.
 *
 * Design principles:
 *  • Floats over the content (absolute position) — never pushes layout
 *  • Collapsed pill is <40 dp tall — unobtrusive
 *  • Expanded panel is a translucent sheet, max ~60% screen height
 *  • Items auto-check when they appear in the active cart
 *  • No heavy styling — monochrome ink/muted palette, single accent tick
 */

import { listAchatsApi } from "@/src/api/list-achats";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Feather } from "@expo/vector-icons";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// ─── Types ───────────────────────────────────────────────────────────────────

interface ListProduct {
  idProduit: string;
  nomProduit: string;
}

interface ShoppingList {
  idListeAchat: string;
  products: ListProduct[];
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ShoppingListWidget() {
  const { theme } = useTheme();
  const { cart } = useCart();
  const { isTablet } = useDeviceType();

  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [activeListIdx, setActiveListIdx] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(true);

  // Animation: panel height 0 → 1
  const anim = useRef(new Animated.Value(0)).current;

  // ── Fetch shopping lists ──────────────────────────────────────────────────
  const fetchLists = useCallback(async () => {
    try {
      setLoading(true);
      const raw: any = await listAchatsApi.getAll();
      const arr: any[] = Array.isArray(raw) ? raw : (raw?.data ?? []);

      const parsed: ShoppingList[] = await Promise.all(
        arr.map(async (l: any) => {
          try {
            const prods: any = await listAchatsApi.listProducts(
              l.idListeAchat ?? l.id,
            );
            const prodArr: any[] = Array.isArray(prods)
              ? prods
              : (prods?.data ?? []);
            return {
              idListeAchat: l.idListeAchat ?? l.id,
              products: prodArr.map((p: any) => ({
                idProduit: p.idProduit ?? p.id,
                nomProduit:
                  p.nomProduit ?? p.nom ?? p.name ?? "Produit inconnu",
              })),
            };
          } catch {
            return { idListeAchat: l.idListeAchat ?? l.id, products: [] };
          }
        }),
      );

      setLists(parsed.filter((l) => l.products.length > 0));
    } catch {
      setLists([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLists();
  }, [fetchLists]);

  // ── Derive which items are in cart ────────────────────────────────────────
  const cartProductIds = useMemo(
    () => new Set(cart.map((i) => i.product?.id).filter(Boolean) as string[]),
    [cart],
  );

  const activeList = lists[activeListIdx] ?? null;

  const checkedCount = useMemo(() => {
    if (!activeList) return 0;
    return activeList.products.filter((p) =>
      cartProductIds.has(p.idProduit),
    ).length;
  }, [activeList, cartProductIds]);

  const pendingCount = activeList
    ? activeList.products.length - checkedCount
    : 0;

  // ── Toggle expand / collapse ──────────────────────────────────────────────
  const toggle = () => {
    const toValue = expanded ? 0 : 1;
    setExpanded(!expanded);
    Animated.spring(anim, {
      toValue,
      useNativeDriver: false,
      damping: 18,
      stiffness: 180,
    }).start();
  };

  const collapse = () => {
    setExpanded(false);
    Animated.spring(anim, {
      toValue: 0,
      useNativeDriver: false,
      damping: 18,
      stiffness: 180,
    }).start();
  };

  // Max panel height = 55% of screen
  const MAX_H = Dimensions.get("window").height * 0.55;
  const panelHeight = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, MAX_H],
  });
  const panelOpacity = anim.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 1, 1],
  });

  // Don't render if no lists and done loading
  if (!loading && lists.length === 0) return null;

  const isDone =
    activeList && activeList.products.length > 0 && pendingCount === 0;

  return (
    <View
      style={[
        styles.anchor,
        isTablet ? { top: 12, bottom: undefined } : { bottom: 16, top: undefined },
      ]}
      pointerEvents="box-none"
    >
      {/* ── Expanded panel (On Mobile: Above Pill / On Tablet: Below Pill) ──────────────────────────────────────────────── */}
      {!isTablet && (
        <Animated.View
          style={[
            styles.panel,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              height: panelHeight,
              opacity: panelOpacity,
              marginBottom: 6,
            },
          ]}
          pointerEvents={expanded ? "auto" : "none"}
        >
          {renderPanelContent()}
        </Animated.View>
      )}

      {/* ── Pill trigger ────────────────────────────────────────────────── */}
      <TouchableOpacity
        onPress={toggle}
        activeOpacity={0.85}
        style={[
          styles.pill,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            shadowColor: theme.ink,
          },
        ]}
      >
        <Feather
          name="list"
          size={14}
          color={isDone ? theme.brand : theme.ink}
        />
        {!expanded && activeList && activeList.products.length > 0 && (
          <Text
            style={[
              styles.pillText,
              { color: pendingCount > 0 ? theme.ink : theme.brand },
            ]}
          >
            {pendingCount > 0
              ? `${pendingCount} restant${pendingCount > 1 ? "s" : ""}`
              : "✓ Complet"}
          </Text>
        )}
        <Feather
          name={expanded ? "chevron-down" : "chevron-up"}
          size={12}
          color={theme.muted}
        />
      </TouchableOpacity>

      {/* ── Expanded panel (On Tablet: Below Pill) ──────────────────────────────────────────────── */}
      {isTablet && (
        <Animated.View
          style={[
            styles.panel,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              height: panelHeight,
              opacity: panelOpacity,
              marginTop: 6,
            },
          ]}
          pointerEvents={expanded ? "auto" : "none"}
        >
          {renderPanelContent()}
        </Animated.View>
      )}
    </View>
  );

  function renderPanelContent() {
    return (
      <>
        {/* Panel header */}
        <View style={[styles.panelHeader, { borderBottomColor: theme.border }]}>
          <View style={styles.panelHeaderLeft}>
            <Feather name="check-square" size={14} color={theme.brand} />
            <Text style={[styles.panelTitle, { color: theme.ink }]}>
              Liste d'achats
            </Text>
            {activeList && (
              <View
                style={[styles.countBadge, { backgroundColor: theme.brand }]}
              >
                <Text style={styles.countBadgeText}>
                  {checkedCount}/{activeList.products.length}
                </Text>
              </View>
            )}
          </View>

          <TouchableOpacity onPress={collapse} hitSlop={8}>
            <Feather name="chevron-down" size={18} color={theme.muted} />
          </TouchableOpacity>
        </View>

        {/* List tabs (if multiple lists) */}
        {lists.length > 1 && (
          <View style={[styles.tabsRow, { borderBottomColor: theme.border }]}>
            {lists.map((l, idx) => (
              <TouchableOpacity
                key={l.idListeAchat}
                onPress={() => setActiveListIdx(idx)}
                style={[
                  styles.tab,
                  idx === activeListIdx && { borderBottomColor: theme.brand },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color: idx === activeListIdx ? theme.brand : theme.muted,
                    },
                  ]}
                >
                  Liste {idx + 1}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Checklist items */}
        <FlatList
          data={activeList?.products ?? []}
          keyExtractor={(p) => p.idProduit}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const checked = cartProductIds.has(item.idProduit);
            return (
              <View style={styles.row}>
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: checked ? theme.brand : theme.border,
                      backgroundColor: checked ? theme.brand : "transparent",
                    },
                  ]}
                >
                  {checked && <Feather name="check" size={10} color="#fff" />}
                </View>
                <Text
                  style={[
                    styles.itemText,
                    {
                      color: checked ? theme.muted : theme.ink,
                      textDecorationLine: checked ? "line-through" : "none",
                    },
                  ]}
                  numberOfLines={1}
                >
                  {item.nomProduit}
                </Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: theme.muted }]}>
              {loading ? "Chargement…" : "Aucun produit"}
            </Text>
          }
        />

        {/* Done state */}
        {isDone && (
          <View
            style={[
              styles.doneBar,
              {
                backgroundColor: theme.brand + "18",
                borderTopColor: theme.border,
              },
            ]}
          >
            <Feather name="check-circle" size={13} color={theme.brand} />
            <Text style={[styles.doneText, { color: theme.brand }]}>
              Tous les articles ajoutés !
            </Text>
          </View>
        )}
      </>
    );
  }
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  anchor: {
    position: "absolute",
    right: 12,
    alignItems: "flex-end",
    zIndex: 200,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  panel: {
    width: 220,
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  panelHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  panelTitle: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  countBadge: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
  },
  tabsRow: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 7,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabText: {
    fontSize: 11,
    fontWeight: "700",
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  itemText: {
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  emptyText: {
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 16,
  },
  doneBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  doneText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
