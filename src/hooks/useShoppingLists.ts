import { listAchatsApi } from "@/src/api/list-achats";
import { mapBackendProduct, Product } from "@/src/data/products";
import {
  CustomItem,
  getCheckedItems,
  getCustomItems,
  removeListData,
  setCheckedItems,
  setCustomItems,
} from "@/src/services/shopping-list-store";
import { useCallback, useEffect, useState } from "react";

// ── Types ────────────────────────────────────────────────────────────────────

export type ShoppingItem = {
  key: string;
  name: string;
  quantity: number;
  checked: boolean;
  isCustom: boolean;
  productId?: string;
  image?: string | null;
};

export type ShoppingList = {
  idList: string;
  name: string;
  date: string;
  items: ShoppingItem[];
};

type BackendList = {
  idList: string;
  idClient: string;
  nameList: string;
  createdAt: string;
  updatedAt: string;
  produits: Record<string, unknown>[];
};

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useShoppingLists() {
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Merge backend lists with local checked/custom state
  const buildLists = useCallback(
    async (backendLists: BackendList[]): Promise<ShoppingList[]> => {
      const result: ShoppingList[] = [];

      for (const bl of backendLists) {
        const checked = await getCheckedItems(bl.idList);
        const customItems = await getCustomItems(bl.idList);

        // Map backend products to shopping items
        const productItems: ShoppingItem[] = (bl.produits ?? []).map((raw) => {
          const p: Product = mapBackendProduct(raw);
          return {
            key: `product_${p.id}`,
            name: p.name,
            quantity: 1,
            checked: checked.has(`product_${p.id}`),
            isCustom: false,
            productId: p.id,
            image: p.image,
          };
        });

        // Map custom items
        const customShoppingItems: ShoppingItem[] = customItems.map((ci) => ({
          key: ci.key,
          name: ci.name,
          quantity: ci.quantity,
          checked: checked.has(ci.key),
          isCustom: true,
        }));

        // Use backend name; fall back gracefully if empty
        const name =
          bl.nameList && bl.nameList.trim().length > 0
            ? bl.nameList.trim()
            : "Liste sans nom";

        // Use backend createdAt for date display
        const date = bl.createdAt
          ? new Date(bl.createdAt).toLocaleDateString("fr-FR", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "";

        result.push({
          idList: bl.idList,
          name,
          date,
          items: [...productItems, ...customShoppingItems],
        });
      }

      return result;
    },
    [],
  );

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = (await listAchatsApi.getAll()) as unknown as BackendList[];
      const merged = await buildLists(Array.isArray(data) ? data : []);
      setLists(merged);
    } catch {
      setError("Impossible de charger les listes.");
    } finally {
      setLoading(false);
    }
  }, [buildLists]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // ── Create ─────────────────────────────────────────────────────────────────

  const createList = useCallback(
    async (name: string, productIds?: string[], customItems?: CustomItem[]) => {
      const exists = lists.some(
        (l) => l.name.toLowerCase() === name.trim().toLowerCase(),
      );
      if (exists) {
        throw new Error("Une liste avec ce nom existe déjà.");
      }

      // Send nameList directly to backend — no more local meta storage
      const data = (await listAchatsApi.create({
        nameList: name.trim(),
        productIds: productIds?.length ? productIds : undefined,
      })) as unknown as BackendList;

      // Persist custom items locally (backend has no custom-item concept)
      if (customItems?.length) {
        await setCustomItems(data.idList, customItems);
      }

      await refresh();
      return data.idList;
    },
    [refresh, lists],
  );

  // ── Delete ─────────────────────────────────────────────────────────────────

  const deleteList = useCallback(async (idList: string) => {
    await listAchatsApi.remove(idList);
    await removeListData(idList);
    setLists((prev) => prev.filter((l) => l.idList !== idList));
  }, []);

  // ── Add product ────────────────────────────────────────────────────────────

  const addProductToList = useCallback(
    async (idList: string, productId: string) => {
      await listAchatsApi.addProducts(idList, [productId]);
      await refresh();
    },
    [refresh],
  );

  // ── Add custom item ────────────────────────────────────────────────────────

  const addCustomItem = useCallback(
    async (idList: string, name: string, quantity: number) => {
      const existing = await getCustomItems(idList);
      const item: CustomItem = {
        key: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        quantity,
      };
      await setCustomItems(idList, [...existing, item]);
      await refresh();
    },
    [refresh],
  );

  // ── Toggle checked ─────────────────────────────────────────────────────────

  const toggleItemChecked = useCallback(
    async (idList: string, itemKey: string) => {
      const checked = await getCheckedItems(idList);
      if (checked.has(itemKey)) {
        checked.delete(itemKey);
      } else {
        checked.add(itemKey);
      }
      await setCheckedItems(idList, checked);

      // Optimistic update
      setLists((prev) =>
        prev.map((l) =>
          l.idList !== idList
            ? l
            : {
                ...l,
                items: l.items.map((it) =>
                  it.key !== itemKey ? it : { ...it, checked: !it.checked },
                ),
              },
        ),
      );
    },
    [],
  );

  // ── Rename list — now persisted to backend ────────────────────────────────

  const renameList = useCallback(
    async (idList: string, newName: string) => {
      const exists = lists.some(
        (l) =>
          l.idList !== idList &&
          l.name.toLowerCase() === newName.trim().toLowerCase(),
      );
      if (exists) {
        throw new Error("Une liste avec ce nom existe déjà.");
      }

      // Persist name to backend
      await listAchatsApi.update(idList, { nameList: newName.trim() });

      // Optimistic update
      setLists((prev) =>
        prev.map((l) =>
          l.idList === idList ? { ...l, name: newName.trim() } : l,
        ),
      );
    },
    [lists],
  );

  const removeCustomItem = useCallback(
    async (idList: string, itemKey: string) => {
      const current = await getCustomItems(idList);

      await setCustomItems(
        idList,
        current.filter((ci) => ci.key !== itemKey),
      );

      const checked = await getCheckedItems(idList);
      checked.delete(itemKey);
      await setCheckedItems(idList, checked);

      await refresh();
    },
    [refresh],
  );

  // ── Replace all products in list ──────────────────────────────────────────

  const replaceProductsInList = useCallback(
    async (idList: string, productIds: string[]) => {
      await listAchatsApi.replaceProducts(idList, productIds);
      await refresh();
    },
    [refresh],
  );

  // ── Remove specific products from list ────────────────────────────────────

  const removeProductFromList = useCallback(
    async (idList: string, productId: string) => {
      await listAchatsApi.removeProducts(idList, [productId]);
      await refresh();
    },
    [refresh],
  );

  // ── Reuse (duplicate) list ────────────────────────────────────────────────

  const reuseList = useCallback(
    async (idList: string) => {
      const source = lists.find((l) => l.idList === idList);
      if (!source) return;

      const productIds = source.items
        .filter((it) => !it.isCustom && it.productId)
        .map((it) => it.productId!);

      const customItems: CustomItem[] = source.items
        .filter((it) => it.isCustom)
        .map((it) => ({
          key: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: it.name,
          quantity: it.quantity,
        }));

      // Generate a unique name for the copy
      const baseName = source.name;
      let copyName = `${baseName} (copie)`;
      let counter = 2;
      while (
        lists.some((l) => l.name.toLowerCase() === copyName.toLowerCase())
      ) {
        copyName = `${baseName} (copie ${counter})`;
        counter++;
      }

      return createList(
        copyName,
        productIds.length ? productIds : undefined,
        customItems.length ? customItems : undefined,
      );
    },
    [lists, createList],
  );

  return {
    lists,
    loading,
    error,
    refresh,
    createList,
    deleteList,
    addProductToList,
    addCustomItem,
    toggleItemChecked,
    reuseList,
    renameList,
    replaceProductsInList,
    removeProductFromList,
    removeCustomItem,
  };
}
