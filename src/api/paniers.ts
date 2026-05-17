import api from "./client";

export const paniersApi = {
  // ─────────────────────────────────────────────
  // PANIERS
  // ─────────────────────────────────────────────

  getAll: () => api.get("/paniers"),

  getMine: () => api.get("/paniers"),

  getById: (id: string) => api.get(`/paniers/${id}`),

  create: (data?: { idClient?: string; idCaddie?: string }) =>
    api.post("/paniers", data),

  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/paniers/${id}`, data),

  remove: (id: string) => api.delete(`/paniers/${id}`),

  deletePanier: (id: string) => api.delete(`/paniers/${id}`),

  // ─────────────────────────────────────────────
  // ITEMS
  // ─────────────────────────────────────────────

  listItems: (panierId: string) => api.get(`/paniers/${panierId}/items`),

  getItems: (panierId: string) => api.get(`/paniers/${panierId}/items`),

  addItem: (
    panierId: string,
    data: {
      idProduit: string;
      qte: number;
    },
  ) => api.post(`/paniers/${panierId}/items`, data),

  updateItem: (
    panierId: string,
    idProduit: string,
    data: {
      qte: number;
    },
  ) => api.patch(`/paniers/${panierId}/items/${idProduit}`, data),

  removeItem: (panierId: string, idProduit: string) =>
    api.delete(`/paniers/${panierId}/items/${idProduit}`),

  // ─────────────────────────────────────────────
  // OFFRES
  // ─────────────────────────────────────────────

  addOffer: (
    panierId: string,
    data: {
      idOffre: string;
      qteOffre: number;
    },
  ) => api.post(`/paniers/${panierId}/offres`, data),

  updateOffer: (
    panierId: string,
    idOffre: string,
    data: {
      qteOffre: number;
    },
  ) => api.patch(`/paniers/${panierId}/offres/${idOffre}`, data),

  removeOffer: (panierId: string, idOffre: string) =>
    api.delete(`/paniers/${panierId}/offres/${idOffre}`),

  // backwards compatibility aliases
  updateOffre: (panierId: string, idOffre: string, qte: number) =>
    api.patch(`/paniers/${panierId}/offres/${idOffre}`, {
      qteOffre: qte,
    }),

  removeOffre: (panierId: string, idOffre: string) =>
    api.delete(`/paniers/${panierId}/offres/${idOffre}`),

  // ─────────────────────────────────────────────
  // CHECKOUT
  // ─────────────────────────────────────────────

  checkoutPanier: async (
    panierId: string,
    data?: {
      idTransaction?: string;
    },
  ) => {
    const response = await api.post(`/paniers/${panierId}/checkout`, data);

    return response.data.data;
  },

  cashierCheckout: async (
    panierId: string,
    data: {
      idClient: string;
      items: { idProduit: string; qte: number; prixUnitaire: number }[];
      tip?: number;
      idTransaction?: string;
    },
  ): Promise<{
    idRecu: string;
    pointsEarned: number;
    finalPrice: number;
    subtotal: number;
    discountApplied: number;
  }> => {
    const response = await api.post(`/paniers/${panierId}/cashier-checkout`, data);
    return response.data ?? response;
  },

  // ─────────────────────────────────────────────
  // RECEIPTS
  // ─────────────────────────────────────────────

  getRecu: (panierId: string) => api.get(`/paniers/${panierId}/recu`),

  getValidationPreview: (panierId: string) =>
    api.get(`/paniers/${panierId}/validation-preview`),

  // ─────────────────────────────────────────────
  // QR / CLAIM
  // ─────────────────────────────────────────────

  getQrToken: (panierId: string) => api.get(`/paniers/${panierId}/qr-token`),

  claim: (token: string) => api.post("/paniers/claim", { token }),
};

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────

export type ProduitPanier = {
  idProduit: string;
  nomProduit: string;
  imageP?: string | null;
  prixP: number;
};

export type OffrePanier = {
  idOffre: string;
  titre: string;
  image?: string | null;
  qte: number;
  prixTotal: number;
};

export type PanierItem =
  | {
    type: "PRODUIT";
    data: {
      idProduit: string;
      nomProduit: string;
      imageP?: string | null;
      qte: number;
      prixUnitaire: number;
    };
  }
  | {
    type: "OFFRE";
    data: OffrePanier;
  };

export type Panier = {
  idPanier: string;
  idClient: string;
  idCaddie?: string | null;
  poidsTotale: number;
  finalPrice?: number | null;
  dateCreation: string;
};