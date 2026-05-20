import api from "./client";

// ─────────────────────────────────────────────
// TYPES — matching the REAL GET /paniers response
// ─────────────────────────────────────────────

export type PanierStatus = "ACTIVE" | "ABANDONED" | "CHECKED_OUT" | "PENDING";

export type Panier = {
  idPanier: string;
  idClient?: string | null;
  idCaddie?: string | null;
  poidsTotale: number;
  finalPrice?: number | null;
  discountAppliedPercent?: number | null;
  pointsUsedForDiscount?: number | null;
  dateCreation: string;
  isPanier?: boolean;
  status: PanierStatus;
  // order link — present when panier has been checked out
  idOrder?: string | null;
  orderId?: string | null;
};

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

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

/** Returns true if a panier from GET /paniers is the current active shopping cart */
export function isActivePanier(p: Panier): boolean {
  return (
    p.status === "ACTIVE" &&
    !p.idOrder &&
    !p.orderId
  );
}

/** Unwrap the raw API response — handles both unwrapped array and { data: [] } shapes */
export function extractPaniers(raw: any): Panier[] {
  if (Array.isArray(raw)) return raw as Panier[];
  if (Array.isArray(raw?.data)) return raw.data as Panier[];
  return [];
}

// ─────────────────────────────────────────────
// API
// ─────────────────────────────────────────────

export const paniersApi = {
  // ── Paniers ──────────────────────────────────

  getAll: () => api.get<Panier[]>("/paniers"),

  getMine: () => api.get<Panier[]>("/paniers"),

  /** Fetch and return ONLY the current ACTIVE panier for this client, or null */
  getActivePanier: async (): Promise<Panier | null> => {
    const raw = await api.get("/paniers");
    const paniers = extractPaniers(raw);
    return paniers.find(isActivePanier) ?? null;
  },

  getById: (id: string) => api.get<Panier>(`/paniers/${id}`),

  create: (data?: { idClient?: string; idCaddie?: string }) =>
    api.post<Panier>("/paniers", data),

  update: (id: string, data: Record<string, unknown>) =>
    api.patch<Panier>(`/paniers/${id}`, data),

  remove: (id: string) => api.delete(`/paniers/${id}`),

  deletePanier: (id: string) => api.delete(`/paniers/${id}`),

  // ── Items ────────────────────────────────────

  listItems: (panierId: string) => api.get(`/paniers/${panierId}/items`),

  getItems: (panierId: string) => api.get(`/paniers/${panierId}/items`),

  addItem: (
    panierId: string,
    data: { idProduit: string; qte: number },
  ) => api.post(`/paniers/${panierId}/items`, data),

  updateItem: (
    panierId: string,
    idProduit: string,
    data: { qte: number },
  ) => api.patch(`/paniers/${panierId}/items/${idProduit}`, data),

  removeItem: (panierId: string, idProduit: string) =>
    api.delete(`/paniers/${panierId}/items/${idProduit}`),

  // ── Offres ───────────────────────────────────

  addOffer: (
    panierId: string,
    data: { idOffre: string; qteOffre: number },
  ) => api.post(`/paniers/${panierId}/offres`, data),

  updateOffer: (
    panierId: string,
    idOffre: string,
    data: { qteOffre: number },
  ) => api.patch(`/paniers/${panierId}/offres/${idOffre}`, data),

  removeOffer: (panierId: string, idOffre: string) =>
    api.delete(`/paniers/${panierId}/offres/${idOffre}`),

  // backwards compatibility aliases
  updateOffre: (panierId: string, idOffre: string, qte: number) =>
    api.patch(`/paniers/${panierId}/offres/${idOffre}`, { qteOffre: qte }),

  removeOffre: (panierId: string, idOffre: string) =>
    api.delete(`/paniers/${panierId}/offres/${idOffre}`),

  // ── Checkout ─────────────────────────────────

  checkoutPanier: async (
    panierId: string,
    data?: { idTransaction?: string },
  ) => {
    const response = await api.post(`/paniers/${panierId}/checkout`, data);
    return (response as any)?.data ?? response;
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
    const response = await api.post(
      `/paniers/${panierId}/cashier-checkout`,
      data,
    );
    return (response as any)?.data ?? response;
  },

  // ── Receipts ─────────────────────────────────

  getRecu: (panierId: string) => api.get(`/paniers/${panierId}/recu`),

  getValidationPreview: (panierId: string) =>
    api.get(`/paniers/${panierId}/validation-preview`),

  // ── QR / Claim ───────────────────────────────

  getQrToken: (panierId: string) => api.get(`/paniers/${panierId}/qr-token`),

  claim: (token: string) => api.post("/paniers/claim", { token }),
};