import { paniersApi } from '@/src/api/paniers';
import { recusApi } from '@/src/api/recus';
import { useCallback, useEffect, useRef, useState } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PurchaseItem {
  idProduit: string;
  nomProduit: string;
  categorie: string;
  qte: number;
  prixUnitaire: number;
  imageP: string | null;
}

export interface PurchaseRecord {
  idPanier: string;
  idRecu: string;
  numRecu: string;
  date: Date;
  methodeDePaiement: string;
  total: number;
  economiesCourse?: number;
  items: PurchaseItem[];
  itemCount: number;
}

interface UsePurchaseHistoryResult {
  purchases: PurchaseRecord[]
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

// ─── Raw API response shapes ──────────────────────────────────────────────────

interface RawPanier {
  idPanier: string;
  status: string; // 'ACTIVE' | 'CHECKED_OUT' | …
  dateCreation: string;
}

interface RawRecuShallow {
  idRecu: string;
  numRecu?: string;
  dateR?: string;
  heureR?: string;
  prix_total?: number;
  methodeDePaiement?: string;
  reduction_totale?: number;
}

interface RawRecuFull extends RawRecuShallow {
  idTransaction: string;
  produits: {
    idProduit: string;
    nomProduit: string;
    imageP: string | null;
    prixUnitaire: number;
    quantite: number;
    subtotal: number;
    categorie?: string;
  }[];
}

// ─── Per-recu cache (module-level, survives component unmount/remount) ────────
//
// Keyed by idRecu. Once a receipt is fetched and has produits[], it never
// changes — it's a completed transaction. We cache indefinitely so navigating
// away and back is instant. Only new receipts (panier IDs not yet in cache)
// trigger network calls.

const recuCache = new Map<string, PurchaseRecord>();

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function usePurchaseHistory(): UsePurchaseHistoryResult {
  const [purchases, setPurchases] = useState<PurchaseRecord[]>(() =>
    // Seed state from cache on first render — instant display if returning to screen
    recuCache.size > 0
      ? [...recuCache.values()].sort((a, b) => b.date.getTime() - a.date.getTime())
      : [],
  );
  const [isLoading, setIsLoading] = useState(recuCache.size === 0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchPurchases = useCallback(async (isRefresh = false) => {
    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (isRefresh) {
      setIsRefreshing(true);
    } else if (recuCache.size === 0) {
      setIsLoading(true);
    }
    setError(null);

    try {
      // ── Step 1 (1 call): fetch all paniers ───────────────────────────────
      // Backend filters by the authenticated client — we only get our own.
      // toPanierResponse includes `status`, so we can skip ACTIVE ones here.
      const raw: any = await paniersApi.getAll();
      const paniers: RawPanier[] = Array.isArray(raw) ? raw : (raw?.data ?? []);

      if (controller.signal.aborted) return;

      // Only CHECKED_OUT paniers have a recu — filter before any further calls.
      const checkedOut = paniers.filter(
        (p) => p.status === 'CHECKED_OUT' || p.status === 'CHECKED_OUT',
      );

      if (checkedOut.length === 0) {
        setPurchases([]);
        recuCache.clear();
        return;
      }

      // ── Step 2 (N parallel calls): resolve recu IDs ───────────────────────
      // Only fetch for paniers whose recu is NOT already in cache.
      // For cached entries we just verify the panier still maps to the same
      // recu — we skip the full detail re-fetch.
      //
      // We use a two-level parallelism:
      //   a) GET /paniers/:id/recu  — gives idRecu (shallow)
      //   b) GET /recus/:id         — gives full record with produits[]
      //
      // Both levels run concurrently across all paniers, rather than
      // sequentially (waterfall). This collapses 1 + N + N into 1 + N
      // where N is only the count of uncached receipts.

      const uncached = isRefresh
        ? checkedOut // on manual refresh, re-validate everything
        : checkedOut.filter((p) => {
          // Check if we already have this panier's recu in cache.
          // We store idPanier on PurchaseRecord for exactly this lookup.
          return ![...recuCache.values()].some((r) => r.idPanier === p.idPanier);
        });

      // Fan out all uncached paniers in parallel through both steps at once.
      const freshResults = await Promise.allSettled(
        uncached.map(async (panier) => {
          // Step 2a: get the shallow recu (idRecu + base fields)
          const shallow = (await paniersApi.getRecu(
            panier.idPanier,
          )) as unknown as RawRecuShallow;

          if (!shallow?.idRecu) return null;
          if (controller.signal.aborted) return null;

          // Step 2b: get the full recu with embedded produits[]
          // GET /recus/:id returns produits[] inline — no extra call needed.
          const full = (await recusApi.getById(
            shallow.idRecu,
          )) as unknown as RawRecuFull;

          if (!full?.idRecu || controller.signal.aborted) return null;

          const items: PurchaseItem[] = (full.produits ?? []).map((p) => ({
            idProduit: p.idProduit,
            nomProduit: p.nomProduit ?? 'Produit inconnu',
            categorie: p.categorie ?? 'AUTRE',
            qte: p.quantite,
            prixUnitaire: p.prixUnitaire,
            imageP: p.imageP ?? null,
          }));

          const record: PurchaseRecord = {
            idPanier: panier.idPanier,
            idRecu: full.idRecu,
            numRecu: full.numRecu ?? shallow.numRecu ?? '',
            date: new Date(full.dateR ?? panier.dateCreation),
            methodeDePaiement: full.methodeDePaiement ?? shallow.methodeDePaiement ?? '',
            total: full.prix_total ?? shallow.prix_total ?? 0,
            economiesCourse: full.reduction_totale ?? 0,
            items,
            itemCount: items.reduce((sum, i) => sum + i.qte, 0),
          };

          // Write to persistent module-level cache
          recuCache.set(full.idRecu, record);
          return record;
        }),
      );

      if (controller.signal.aborted) return;

      // On refresh: evict cache entries for paniers no longer in the response
      if (isRefresh) {
        const currentPanierIds = new Set(checkedOut.map((p) => p.idPanier));
        for (const [id, rec] of recuCache.entries()) {
          if (!currentPanierIds.has(rec.idPanier)) recuCache.delete(id);
        }
      }

      // Merge fresh results into cache (already done above) and build final list
      // from the full cache — gives us both cached + newly fetched records.
      const all = [...recuCache.values()].sort(
        (a, b) => b.date.getTime() - a.date.getTime(),
      );

      setPurchases(all);

      // Surface any individual fetch errors as a non-blocking warning
      const failed = freshResults.filter((r) => r.status === 'rejected').length;
      if (failed > 0) {
        setError(`${failed} reçu(s) n'ont pas pu être chargés.`);
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      const msg = err instanceof Error ? err.message : 'Erreur de chargement';
      setError(msg);
      // Keep stale cache data visible rather than showing an empty screen
      if (recuCache.size > 0) {
        setPurchases(
          [...recuCache.values()].sort((a, b) => b.date.getTime() - a.date.getTime()),
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchPurchases();
    return () => {
      abortRef.current?.abort();
    };
  }, [fetchPurchases]);

  const refetch = useCallback(() => fetchPurchases(true), [fetchPurchases]);

  return { purchases, isLoading, isRefreshing, error, refetch };
}