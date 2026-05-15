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
  purchases: PurchaseRecord[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

// ─── Raw API response shapes ──────────────────────────────────────────────────

interface RawPanier {
  idPanier: string;
  idCaddie: string | null;
  poidsTotale: number;
  dateCreation: string;
}

interface RawRecuShallow {
  idRecu: string;
}

// Shape returned by GET /recus/:id — includes embedded produits[]
interface RawRecuFull {
  idRecu: string;
  numRecu: string;
  idTransaction: string;
  dateR: string;
  heureR: string;
  methodeDePaiement: string;
  prix_total: number;
  reduction_totale?: number;
  produits: {
    idProduit: string;
    nomProduit: string;
    imageP: string | null;
    prixUnitaire: number;
    quantite: number;        // note: backend uses "quantite" not "qte" here
    subtotal: number;
    categorie?: string;
  }[];
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function usePurchaseHistory(): UsePurchaseHistoryResult {
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef<PurchaseRecord[] | null>(null);

  const fetchPurchases = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else if (!cacheRef.current) {
      setIsLoading(true);
    }
    setError(null);

    try {
      // ── 1 call: get all paniers ───────────────────────────────────────────
      const paniers = (await paniersApi.getAll()) as unknown as RawPanier[];
      if (!Array.isArray(paniers) || paniers.length === 0) {
        setPurchases([]);
        return;
      }

      // ── N calls (parallel): get recu id for each panier ──────────────────
      // Paniers with no recu are still active (not checked out) — skip them.
      const recuIdResults = await Promise.allSettled(
        paniers.map(async (p) => {
          const shallow = (await paniersApi.getRecu(p.idPanier)) as unknown as RawRecuShallow;
          if (!shallow?.idRecu) return null;
          return { idPanier: p.idPanier, idRecu: shallow.idRecu };
        }),
      );

      const checkedOut = recuIdResults
        .filter((r): r is PromiseFulfilledResult<{ idPanier: string; idRecu: string } | null> =>
          r.status === 'fulfilled',
        )
        .map((r) => r.value)
        .filter((v): v is { idPanier: string; idRecu: string } => v !== null);

      if (checkedOut.length === 0) {
        setPurchases([]);
        return;
      }

      // ── N calls (parallel): fetch full recu with embedded items ───────────
      // GET /recus/:id returns produits[] inline — no separate items call needed.
      const recuResults = await Promise.allSettled(
        checkedOut.map(async ({ idPanier, idRecu }) => {
          const full = (await recusApi.getById(idRecu)) as unknown as RawRecuFull;
          if (!full?.idRecu) return null;

          const items: PurchaseItem[] = (full.produits ?? []).map((p) => ({
            idProduit: p.idProduit,
            nomProduit: p.nomProduit ?? 'Produit inconnu',
            categorie: p.categorie ?? 'AUTRE',
            qte: p.quantite,
            prixUnitaire: p.prixUnitaire,
            imageP: p.imageP ?? null,
          }));

          return {
            idPanier,
            idRecu: full.idRecu,
            numRecu: full.numRecu,
            date: new Date(full.dateR),
            methodeDePaiement: full.methodeDePaiement,
            total: full.prix_total,
            economiesCourse: full.reduction_totale ?? 0,
            items,
            itemCount: items.reduce((sum, i) => sum + i.qte, 0),
          } satisfies PurchaseRecord;
        }),
      );

      const completed = recuResults
        .filter((r): r is PromiseFulfilledResult<PurchaseRecord | null> => r.status === 'fulfilled')
        .map((r) => r.value)
        .filter((r): r is PurchaseRecord => r !== null)
        .sort((a, b) => b.date.getTime() - a.date.getTime());

      cacheRef.current = completed;
      setPurchases(completed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur de chargement';
      setError(msg);
      if (cacheRef.current) {
        setPurchases(cacheRef.current);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  const refetch = useCallback(() => fetchPurchases(true), [fetchPurchases]);

  return { purchases, isLoading, isRefreshing, error, refetch };
}