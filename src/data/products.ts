import { ImageSourcePropType } from "react-native";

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

// Client-side product shape used across UI components
// Backend data is mapped to this shape via mapBackendProduct()
export type Product = {
  id: string;
  name: string;
  price: number;
  category: string;
  unit: string;
  icon: string;
  inStock: string;
  discount?: number;
  description: string;
  weight?: string;
  location?: string;
  image?: string | null;
  barcode?: string;
  quantity: number;
  proteins?: number;
  glucides?: number;
  lipides?: number;
  ingredients?: string[];
  preferences?: string[];
  rating: number;
  vectorEmbeddings?: number[];
  event?: string;
};

// Maps backend product response to client-side Product type
export function mapBackendProduct(raw: any): Product {
  if (!raw) throw new Error("Invalid product payload");

  const category = raw.categorie || "EPICERIE";

  // Determine if product is in stock
  const inStock = raw.instock === "EN_STOCK" || raw.instock === true;

  // Calculate discount percentage if needed
  let discount: number | undefined = undefined;
  if (raw.originalPrice && raw.prixP < raw.originalPrice) {
    discount = Math.round(
      ((raw.originalPrice - raw.prixP) / raw.originalPrice) * 100
    );
  }

  return {
    id: String(raw.idProduit),
    name: raw.nomProduit,
    price: Number(raw.prixP),
    category,
    unit: raw.poids ? `${raw.poids}kg` : "unité",
    icon: CATEGORY_ICONS[category] || "package",
    inStock,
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
    ingredients: raw.ingredients ?? [],
    preferences: raw.labelsAlimentaires ?? [],
    rating: Number(raw.noteGenerale ?? 0),
    vectorEmbeddings: raw.vectorEmbeddingsP ?? [],
    event: raw.evenement ?? undefined,
  };
}