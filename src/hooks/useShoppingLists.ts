import { listAchatsApi } from '@/src/api/list-achats';
import { mapBackendProduct, Product } from '@/src/data/products';
import {
  CustomItem,
  getAllListMetas,
  getCheckedItems,
  getCustomItems,
  ListMeta,
  removeListData,
  setCheckedItems,
  setCustomItems,
  setListMeta,
} from '@/src/services/shopping-list-store';
import { useCallback, useEffect, useState } from 'react';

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
  produits: Record<string, unknown>[];
};

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useShoppingLists() {
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Merge backend lists with local metadata
  const buildLists = useCallback(
    async (backendLists: BackendList[]): Promise<ShoppingList[]> => {
      const allMetas = await getAllListMetas();
      const metaMap = new Map(allMetas.map((m) => [m.idList, m]));

      const result: ShoppingList[] = [];

      for (const bl of backendLists) {
        const meta = metaMap.get(bl.idList);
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

        result.push({
          idList: bl.idList,
          name: meta?.name ?? 'Liste sans nom',
          date: meta?.createdAt
            ? new Date(meta.createdAt).toLocaleDateString('fr-FR', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
            : '',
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
      setError('Impossible de charger les listes.');
    } finally {
      setLoading(false);
    }
  }, [buildLists]);

  useEffect(() => { refresh(); }, [refresh]);

  // ── Create ─────────────────────────────────────────────────────────────────

  const createList = useCallback(
    async (
      name: string,
      productIds?: string[],
      customItems?: CustomItem[],
    ) => {
      const exists = lists.some(
        (l) => l.name.toLowerCase() === name.trim().toLowerCase()
      );
      if (exists) {
        throw new Error("Une liste avec ce nom existe déjà.");
      }

      const data = (await listAchatsApi.create({
        productIds: productIds?.length ? productIds : undefined,
      })) as unknown as BackendList;

      // Persist name + date locally
      const meta: ListMeta = {
        idList: data.idList,
        name,
        createdAt: new Date().toISOString(),
      };
      await setListMeta(data.idList, meta);

      // Persist custom items if any
      if (customItems?.length) {
        await setCustomItems(data.idList, customItems);
      }

      await refresh();
      return data.idList;
    },
    [refresh, lists],
  );

  // ── Delete ─────────────────────────────────────────────────────────────────

  const deleteList = useCallback(
    async (idList: string) => {
      await listAchatsApi.remove(idList);
      await removeListData(idList);
      setLists((prev) => prev.filter((l) => l.idList !== idList));
    },
    [],
  );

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

  // ── Rename list ────────────────────────────────────────────────────────────

  const renameList = useCallback(
    async (idList: string, newName: string) => {
      const exists = lists.some(
        (l) =>
          l.idList !== idList && l.name.toLowerCase() === newName.trim().toLowerCase()
      );
      if (exists) {
        throw new Error("Une liste avec ce nom existe déjà.");
      }

      // Name is stored locally only — backend doesn't have a name field
      const meta: ListMeta = {
        idList,
        name: newName,
        createdAt: new Date().toISOString(),
      };
      await setListMeta(idList, meta);
      setLists((prev) =>
        prev.map((l) => (l.idList === idList ? { ...l, name: newName } : l)),
      );
    },
    [lists],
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



  const reuseList = useCallback(
    async (idList: string) => {
      const source = lists.find((l) => l.idList === idList);
      if (!source) return;

      // Collect product IDs from the source list
      const productIds = source.items
        .filter((it) => !it.isCustom && it.productId)
        .map((it) => it.productId!);

      // Collect custom items (reset keys for uniqueness)
      const customItems: CustomItem[] = source.items
        .filter((it) => it.isCustom)
        .map((it) => ({
          key: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: it.name,
          quantity: it.quantity,
        }));

      return createList(
        source.name,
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
  };
}