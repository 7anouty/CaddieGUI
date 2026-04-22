import AsyncStorage from '@react-native-async-storage/async-storage';

// Keys
const META_PREFIX = 'sl_meta_';
const CUSTOM_PREFIX = 'sl_custom_';
const CHECKED_PREFIX = 'sl_checked_';

// ── Types ────────────────────────────────────────────────────────────────────

export type ListMeta = {
  idList: string;
  name: string;
  createdAt: string; // ISO
};

export type CustomItem = {
  key: string; // unique identifier (generated at creation)
  name: string;
  quantity: number;
};

// ── Metadata (name + date per list) ──────────────────────────────────────────

export async function getListMeta(idList: string): Promise<ListMeta | null> {
  const raw = await AsyncStorage.getItem(META_PREFIX + idList);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export async function setListMeta(idList: string, meta: ListMeta): Promise<void> {
  await AsyncStorage.setItem(META_PREFIX + idList, JSON.stringify(meta));
}

export async function getAllListMetas(): Promise<ListMeta[]> {
  const keys = await AsyncStorage.getAllKeys();
  const metaKeys = keys.filter((k) => k.startsWith(META_PREFIX));
  if (metaKeys.length === 0) return [];

  const pairs = await AsyncStorage.multiGet(metaKeys);
  const metas: ListMeta[] = [];
  for (const [, raw] of pairs) {
    if (!raw) continue;
    try { metas.push(JSON.parse(raw)); } catch { /* skip corrupt */ }
  }
  return metas;
}

// ── Custom items (non-catalog items added by user) ───────────────────────────

export async function getCustomItems(idList: string): Promise<CustomItem[]> {
  const raw = await AsyncStorage.getItem(CUSTOM_PREFIX + idList);
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return []; }
}

export async function setCustomItems(idList: string, items: CustomItem[]): Promise<void> {
  await AsyncStorage.setItem(CUSTOM_PREFIX + idList, JSON.stringify(items));
}

// ── Checked state (set of item keys that are checked off) ────────────────────

export async function getCheckedItems(idList: string): Promise<Set<string>> {
  const raw = await AsyncStorage.getItem(CHECKED_PREFIX + idList);
  if (!raw) return new Set();
  try { return new Set(JSON.parse(raw) as string[]); } catch { return new Set(); }
}

export async function setCheckedItems(idList: string, checked: Set<string>): Promise<void> {
  await AsyncStorage.setItem(CHECKED_PREFIX + idList, JSON.stringify([...checked]));
}

// ── Cleanup ──────────────────────────────────────────────────────────────────

export async function removeListData(idList: string): Promise<void> {
  await AsyncStorage.multiRemove([
    META_PREFIX + idList,
    CUSTOM_PREFIX + idList,
    CHECKED_PREFIX + idList,
  ]);
}
