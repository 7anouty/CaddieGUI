import i18n from "../i18n";
import api from "./client";

export type Category = {
  id: string;
  label: string;
  icon: string;
};

export const CATEGORIES: Category[] = [
  { id: "all", label: "Tous", icon: "grid" },
  { id: "FRUITS_LEGUMES", label: "Fruits & Légumes", icon: "sun" },
  { id: "LAITIER", label: "Laitier", icon: "droplet" },
  { id: "EPICERIE", label: "Épicerie", icon: "package" },
  { id: "BOISSON", label: "Boissons", icon: "coffee" },
  { id: "BOULANGERIE", label: "Boulangerie", icon: "feather" },
  { id: "VIANDE", label: "Viandes", icon: "heart" },
  { id: "SURGELE", label: "Surgelés", icon: "thermometer" },
  { id: "SNACK", label: "Snack", icon: "zap" },
];

// Maps backend CategorieProduit enum to display names
export const CATEGORY_LABELS: Record<string, string> = {
  FRUITS_LEGUMES: "Fruits & Légumes",
  LAITIER: "Laitier",
  EPICERIE: "Épicerie",
  BOISSON: "Boissons",
  BOULANGERIE: "Boulangerie",
  VIANDE: "Viandes",
  SURGELE: "Surgelés",
  SNACK: "Snack",
};

// Icon lookup by backend category enum
const CATEGORY_ICONS: Record<string, string> = {
  FRUITS_LEGUMES: "sun",
  LAITIER: "droplet",
  EPICERIE: "package",
  BOISSON: "coffee",
  BOULANGERIE: "feather",
  VIANDE: "heart",
  SURGELE: "thermometer",
  SNACK: "zap",
};

export enum StockStatus {
  EN_STOCK = "EN_STOCK",
  RUPTURE = "RUPTURE",
  STOCK_FAIBLE = "STOCK_FAIBLE",
}

export enum Composants {
  EAU = "EAU",
  SUCRE = "SUCRE",
  AROME = "AROME",
  COLORANT = "COLORANT",
  SEL = "SEL",
  HUILE_VEGETALE = "HUILE_VEGETALE",
  LAIT = "LAIT",
  BEURRE = "BEURRE",
  OEUFS = "OEUFS",
  GELATINE = "GELATINE",
  FARINE = "FARINE",
  GLUTEN = "GLUTEN",
  NOIX = "NOIX",
  POISSON = "POISSON",
}



export const INGREDIENT_LABELS: Record<Composants, string> = {
  [Composants.EAU]: "Eau",
  [Composants.SUCRE]: "Sucre",
  [Composants.AROME]: "Arôme",
  [Composants.COLORANT]: "Colorant",
  [Composants.SEL]: "Sel",
  [Composants.HUILE_VEGETALE]: "Huile végétale",
  [Composants.LAIT]: "Lait",
  [Composants.BEURRE]: "Beurre",
  [Composants.OEUFS]: "Œufs",
  [Composants.GELATINE]: "Gélatine",
  [Composants.FARINE]: "Farine",
  [Composants.GLUTEN]: "Gluten",
  [Composants.NOIX]: "Noix",
  [Composants.POISSON]: "Poisson",
};

export function formatIngredients(ingredients: Composants[]): string[] {
  return ingredients.map((i) => i18n.t(`ingredients.${i}`) ?? i);
}

// Client-side product shape used across UI components
// Backend data is mapped to this shape via mapBackendProduct()
export type Product = {
  id: string;
  name: string;
  price: number;
  category: string;
  unit: string;
  icon: string;
  inStock: StockStatus;
  discount?: number;
  originalPrice?: number;
  description: string;
  weight?: string;
  location?: string;
  image?: string | null;
  barcode?: string;
  quantity: number;
  proteins?: number;
  glucides?: number;
  lipides?: number;
  ingredients: string[];
  ingredientKeys?: string[];
  preferences?: string[];
  rating: number;
  nombreAvis: number;
  /** Alias for nombreAvis — used by UI components */
  ratingCount: number;
  /** Dietary/event labels shown as badges e.g. BIO, VEGAN, RAMADAN */
  tags?: string[];
  vectorEmbeddings?: number[];
  event?: string;
};

type RawProduct = Record<string, any>;

const unwrapProductsPayload = (payload: any): RawProduct[] => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.products)) return payload.products;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

// Maps backend product response to client-side Product type
export function mapBackendProduct(raw: any): Product {
  if (!raw) throw new Error("Invalid product payload");

  const category = raw.categorie || "EPICERIE";

  // Determine if product is in stock
  const inStock: StockStatus =
    raw.instock && Object.values(StockStatus).includes(raw.instock)
      ? raw.instock
      : StockStatus.RUPTURE;

  // Calculate discount percentage if needed
  let discount: number | undefined = undefined;
  if (raw.originalPrice && raw.prixP < raw.originalPrice) {
    discount = Math.round(
      ((raw.originalPrice - raw.prixP) / raw.originalPrice) * 100,
    );
  }

  return {
    id: String(raw.idProduit),
    name: raw.nomProduit,
    price: Number(raw.prixP),
    category,
    unit: `${raw.quantite} unité`,
    icon: CATEGORY_ICONS[category] || "package",
    inStock: inStock,
    discount,
    description: raw.nomProduit,
    weight: raw.poids ? `${raw.poids}kg` : undefined,
    location: raw.rayon,
    image: raw.imageP,
    barcode: raw.barcodeP,
    quantity: Number(raw.quantite ?? 0),
    proteins: Number(raw.proteins ?? 0),
    glucides: Number(raw.glucides ?? 0),
    lipides: Number(raw.lipides ?? 0),
    ingredients: Array.isArray(raw.ingredients)
      ? raw.ingredients.filter(Boolean).map((i: string) => {
        const key = i?.toUpperCase?.();
        return i18n.t(`ingredients.${key}`) || i;
      })
      : [],
    ingredientKeys: Array.isArray(raw.ingredients)
      ? raw.ingredients.filter(Boolean).map((i: string) => i.toUpperCase())
      : [],
    preferences: raw.labelsAlimentaires ?? [],
    rating: Number(raw.noteGenerale ?? 0),
    nombreAvis: Number(raw.nombreAvis ?? 0),
    ratingCount: Number(raw.nombreAvis ?? 0),
    tags: [
      ...(Array.isArray(raw.labelsAlimentaires) ? raw.labelsAlimentaires : []),
      ...(raw.evenement && raw.evenement !== "NORMAL" ? [raw.evenement] : []),
    ].filter(Boolean) as string[],
    vectorEmbeddings: raw.vectorEmbeddingsP ?? [],
    event: raw.evenement ?? undefined,
  };
}

// ========== ADDED productsApi ==========
export const productsApi = {
  /**
   * Fetch products from the backend.
   * Optionally pass `categorie` to filter server-side (matches backend ListProductsDto).
   * Note: the backend does NOT support a free-text search param — text filtering is
   * done client-side after the category-filtered fetch.
   */
  getAll: async (filters?: { categorie?: string }): Promise<RawProduct[]> => {
    const params: Record<string, string> = {};
    if (filters?.categorie && filters.categorie !== "all") {
      params.categorie = filters.categorie;
    }
    const response = await api.get("/products", {
      params: Object.keys(params).length ? params : undefined,
    });
    return unwrapProductsPayload(response);
  },

  getById: (id: string): Promise<any> => api.get(`/products/${id}`),

  getByBarcode: async (barcode: string): Promise<any> => {
    const normalizedBarcode = barcode.trim();

    try {
      return await api.get(`/products/barcode/${encodeURIComponent(normalizedBarcode)}`);
    } catch (error: any) {
      const status = error?.response?.status;
      if (status && status !== 404) throw error;

      const products = await productsApi.getAll();
      return (
        products.find((product) => String(product?.barcodeP ?? "").trim() === normalizedBarcode) ??
        null
      );
    }
  },

  rate: (productId: string, note: number): Promise<void> =>
    api.post(`/products/${productId}/rate`, { note }),
};