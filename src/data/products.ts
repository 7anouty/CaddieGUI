import { ImageSourcePropType } from 'react-native';

export type Category = {
  id: string;
  label: string;
  icon: string;
};

export const CATEGORIES: Category[] = [
  { id: 'all', label: 'Tous', icon: 'grid' },
  { id: 'fruits', label: 'Fruits & Legumes', icon: 'sun' },
  { id: 'laitier', label: 'Laitier', icon: 'droplet' },
  { id: 'epicerie', label: 'Epicerie', icon: 'package' },
  { id: 'boissons', label: 'Boissons', icon: 'coffee' },
  { id: 'boulangerie', label: 'Boulangerie', icon: 'feather' },
  { id: 'viandes', label: 'Viandes', icon: 'heart' },
  { id: 'surgeles', label: 'Surgeles', icon: 'thermometer' },
  { id: 'snack', label: 'Snack', icon: 'zap' },
];

// Maps backend categorie enum to local category id for filtering
export const BACKEND_CATEGORY_MAP: Record<string, string> = {
  FRUITS_LEGUMES: 'fruits',
  LAITIER: 'laitier',
  EPICERIE: 'epicerie',
  BOISSON: 'boissons',
  BOULANGERIE: 'boulangerie',
  VIANDE: 'viandes',
  SURGELE: 'surgeles',
  SNACK: 'snack',
};

// Client-side product shape used across UI components.
// Backend data is mapped to this shape via mapBackendProduct().
export type Product = {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  category: string;
  unit: string;
  icon: string | ImageSourcePropType;
  inStock: boolean;
  discount?: number;
  description: string;
  weight?: string;
  location?: string;
  image?: string;
  barcode?: string;
  nutrition?: {
    calories: number;
    protein: number;
    fat: number;
    carbs: number;
  };
  ingredients?: string[];
  tags?: string[];
  rating: number;
  ratingCount: number;
};

// Icon lookup by category for products that don't have images
const CATEGORY_ICONS: Record<string, string> = {
  fruits: 'sun',
  laitier: 'droplet',
  epicerie: 'package',
  boissons: 'coffee',
  boulangerie: 'feather',
  viandes: 'heart',
  surgeles: 'thermometer',
  snack: 'zap',
};

// Maps a backend product response object to the client-side Product type
export function mapBackendProduct(raw: Record<string, any>): Product {
  const category = BACKEND_CATEGORY_MAP[raw.categorie] ?? raw.categorie?.toLowerCase() ?? 'epicerie';
  return {
    id: raw.idProduit,
    name: raw.nomProduit,
    price: raw.prixP,
    category,
    unit: raw.poids ? `${raw.poids}kg` : 'unite',
    icon: raw.imageP || CATEGORY_ICONS[category] || 'package',
    inStock: raw.instock ?? true,
    description: raw.nomProduit,
    weight: raw.poids ? `${raw.poids}kg` : undefined,
    location: raw.rayon,
    image: raw.imageP,
    barcode: raw.barcodeP,
    ingredients: raw.ingredients,
    tags: raw.labelsAlimentaires,
    rating: raw.noteGenerale ?? 0,
    ratingCount: 0,
  };
}
