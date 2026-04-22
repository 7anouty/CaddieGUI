// Backend-aligned TypeScript DTOs
// Matches Prisma schema + controller response shapes

export interface UserDTO {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  numTelephone: string;
  username: string;
  role: "CLIENT" | "EMPLOYE" | "GERANT";
  points: number;
  createdAt: string;
  allergies: string[];
  preferencesAlimentaires: string[];
}

export interface LoginResponseDTO {
  user: UserDTO;
  accessToken: string;
  refreshToken?: string;
}

export interface FideliteSummaryDTO {
  points: number;
  totalEarned: number;
  totalSpent: number;
  rewards?: FideliteRewardDTO[];
}

export interface FideliteRewardDTO {
  idReward: string;
  titre: string;
  description: string | null;
  pointsCost: number;
  discountPercent: number;
  isActive: boolean;
}

export interface CouponDTO {
  idCoupon: string;
  code: string;
  status: "ACTIVE" | "USED" | "EXPIRED";
  issuedAt: string;
  expiresAt: string | null;
  usedAt: string | null;
  reward: {
    titre: string;
    discountPercent: number;
  };
}

export interface PointsTransactionDTO {
  id: string;
  type: "EARN" | "SPEND" | "ADJUST";
  amount: number;
  description: string | null;
  createdAt: string;
}

export interface ProductDTO {
  idProduit: string;
  nomProduit: string;
  barcodeP: string;
  prixP: number;
  imageP: string | null;
  instock: boolean;
  quantite: number;
  poids: number;
  rayon: string;
  categorie: string;
  evenement: string;
  labelsAlimentaires: string[];
  ingredients: string[];
  noteGenerale: number;
}
