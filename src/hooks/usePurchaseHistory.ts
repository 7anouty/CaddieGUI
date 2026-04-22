import { useCallback, useEffect, useRef, useState } from 'react';
import { paniersApi } from '@/src/api/paniers';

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

// ─── Raw API response shapes ─────────────────────────────────────────────────

interface RawPanier {
  idPanier: string;
  idCaddie: string | null;
  poidsTotale: number;
  dateCreation: string;
}

interface RawRecu {
  idRecu: string;
  numRecu: string;
  idTransaction: string;
  dateR: string;
  heureR: string;
  methodeDePaiement: string;
  prix_total: number;
  reduction_totale?: number; // Backend calculated savings
}

interface RawProduitPanier {
  idProduitPanier: string;
  idProduit: string;
  idPanier: string;
  qte: number;
  prixUnitaire: number;
  produit: {
    idProduit: string;
    nomProduit: string;
    categorie: string;
    imageP: string | null;
    [key: string]: unknown;
  };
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
      const paniers = (await paniersApi.getAll()) as unknown as RawPanier[];
      if (!Array.isArray(paniers)) {
        setPurchases([]);
        return;
      }

      // Fetch recu + items for each panier in parallel
      // Paniers without a recu are still active (not checked out)
      const results = await Promise.allSettled(
        paniers.map(async (p): Promise<PurchaseRecord | null> => {
          try {
            const recu = (await paniersApi.getRecu(p.idPanier)) as unknown as RawRecu;
            if (!recu?.idRecu) return null;

            const rawItems = (await paniersApi.listItems(p.idPanier)) as unknown as RawProduitPanier[];
            const items: PurchaseItem[] = (rawItems ?? []).map((item) => ({
              idProduit: item.idProduit,
              nomProduit: item.produit?.nomProduit ?? 'Produit inconnu',
              categorie: item.produit?.categorie ?? 'AUTRE',
              qte: item.qte,
              prixUnitaire: item.prixUnitaire,
              imageP: item.produit?.imageP ?? null,
            }));

            return {
              idPanier: p.idPanier,
              idRecu: recu.idRecu,
              numRecu: recu.numRecu,
              date: new Date(recu.dateR),
              methodeDePaiement: recu.methodeDePaiement,
              total: recu.prix_total,
              economiesCourse: recu.reduction_totale ?? 0,
              items,
              itemCount: items.reduce((sum, i) => sum + i.qte, 0),
            };
          } catch {
            // Panier has no recu (not checked out) or fetch failed -- skip
            return null;
          }
        }),
      );

      const completed = results
        .filter((r): r is PromiseFulfilledResult<PurchaseRecord | null> => r.status === 'fulfilled')
        .map((r) => r.value)
        .filter((r): r is PurchaseRecord => r !== null)
        .sort((a, b) => b.date.getTime() - a.date.getTime());

      cacheRef.current = completed;
      setPurchases(completed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur de chargement';
      setError(msg);
      // Fall back to cache if available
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
