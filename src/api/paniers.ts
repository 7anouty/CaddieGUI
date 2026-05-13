import api from "./client";

export const paniersApi = {
  create: (body?: { idCaddie?: string }) => api.post("/paniers", body),

  getMine: () => api.get("/paniers"),

  getById: (id: string) => api.get(`/paniers/${id}`),

  getItems: (id: string) => api.get(`/paniers/${id}/items`),

  addItem: (
    id: string,
    body: {
      idProduit: string;
      qte: number;
    },
  ) => api.post(`/paniers/${id}/items`, body),

  updateItem: (
    id: string,
    idProduit: string,
    body: {
      qte: number;
    },
  ) => api.patch(`/paniers/${id}/items/${idProduit}`, body),

  removeItem: (id: string, idProduit: string) =>
    api.delete(`/paniers/${id}/items/${idProduit}`),

  addOffer: (
    id: string,
    body: {
      idOffre: string;
      qteOffre: number;
    },
  ) => api.post(`/paniers/${id}/offres`, body),

  updateOffer: (
    id: string,
    idOffre: string,
    body: {
      qteOffre: number;
    },
  ) => api.patch(`/paniers/${id}/offres/${idOffre}`, body),

  removeOffer: (id: string, idOffre: string) =>
    api.delete(`/paniers/${id}/offres/${idOffre}`),

  deletePanier: (id: string) => api.delete(`/paniers/${id}`),

  updateOffre: (idPanier: string, idOffre: string, qte: number) =>
    api.patch(`/paniers/${idPanier}/offres/${idOffre}`, { qte }),

  removeOffre: (idPanier: string, idOffre: string) =>
    api.delete(`/paniers/${idPanier}/offres/${idOffre}`),

  checkout: (
    id: string,
    body?: {
      idTransaction?: string;
    },
  ) => api.post(`/paniers/${id}/checkout`, body),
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

export type Panier = {
  idPanier: string;
  idClient: string;
  idCaddie?: string | null;
  poidsTotale: number;
  finalPrice?: number | null;
  dateCreation: string;
};
