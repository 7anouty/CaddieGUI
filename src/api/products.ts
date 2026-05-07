import api from "./client";

export interface ProductFilters {
  categorie?: string;
  evenement?: string;
  rayon?: string;
  instock?: "EN_STOCK" | "RUPTURE" | "STOCK_FAIBLE";
  labelAlimentaire?: string;
  minNoteGenerale?: number;
  maxNoteGenerale?: number;
}

export const productsApi = {
  getAll: (filters?: ProductFilters) =>
    api.get("/products", { params: filters }),

  getById: (id: string) => api.get(`/products/${id}`),

  getByBarcode: (barcode: string) => api.get(`/products/barcode/${barcode}`),

  // Backend has no dedicated search endpoint; filter client-side or use
  // the categorie/label query params on GET /products.
  search: (query: string, filters?: ProductFilters) =>
    api.get("/products", { params: { ...filters, q: query } }),

  create: (data: FormData) =>
    api.post("/products", data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/products/${id}`, data),

  remove: (id: string) => api.delete(`/products/${id}`),

  rate: (id: string, note: number) =>
    api.post(`/products/${id}/rate`, { note }),
};