import React, { createContext, useContext, useState } from "react";
import { paniersApi } from "@/src/api/paniers";
import { Panier, PanierItem } from "@/src/types/panier";

type PanierContextType = {
  panier: Panier | null;
  items: PanierItem[];
  loading: boolean;

  refreshPanier: () => Promise<void>;

  addItem: (idProduit: string, qte?: number) => Promise<void>;
  updateItem: (idProduit: string, qte: number) => Promise<void>;
  removeItem: (idProduit: string) => Promise<void>;

  addOffer: (idOffre: string, qteOffre?: number) => Promise<void>;
};

const PanierContext = createContext<PanierContextType>(
  {} as PanierContextType
);

export const PanierProvider = ({
  children,
  panierId,
}: {
  children: React.ReactNode;
  panierId: string;
}) => {
  const [panier, setPanier] = useState<Panier | null>(null);
  const [items, setItems] = useState<PanierItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshPanier = async () => {
    setLoading(true);
    try {
      const [p, i] = await Promise.all([
        paniersApi.getById(panierId),
        paniersApi.getItems(panierId),
      ]);

      setPanier(p.data.data);
      setItems(i.data.data);
    } finally {
      setLoading(false);
    }
  };

  const addItem = async (idProduit: string, qte = 1) => {
    await paniersApi.addItem(panierId, { idProduit, qte });
    await refreshPanier();
  };

  const updateItem = async (idProduit: string, qte: number) => {
    await paniersApi.updateItem(panierId, idProduit, {qte});
    await refreshPanier();
  };

  const removeItem = async (idProduit: string) => {
    await paniersApi.removeItem(panierId, idProduit);
    await refreshPanier();
  };

  const addOffer = async (idOffre: string, qteOffre = 1) => {
    await paniersApi.addOffer(panierId, { idOffre, qteOffre });
    await refreshPanier();
  };

  return (
    <PanierContext.Provider
      value={{
        panier,
        items,
        loading,
        refreshPanier,
        addItem,
        updateItem,
        removeItem,
        addOffer,
      }}
    >
      {children}
    </PanierContext.Provider>
  );
};

export const usePanier = () => useContext(PanierContext);
export type Panier = {
  idPanier: string;
  idClient: string;
  idCaddie?: string | null;

  poidsTotale: number;
  finalPrice?: number;

  discountAppliedPercent?: number;
  pointsUsedForDiscount?: number;

  dateCreation: string;

  totalItems?: number;
};

export type ProduitPanier = {
  idProduit: string;

  nomProduit: string;

  image?: string;

  prixUnitaire: number;

  qte: number;
};

export type PanierItem =
  | {
      type: "PRODUIT";
      data: ProduitPanier;
    }
  | {
      type: "OFFRE";
      data: OffrePanier;
    };

export type OffrePanier = {
  idOffre: string;

  titre: string;

  image?: string;

  qte: number;

  prixTotal: number;
};
