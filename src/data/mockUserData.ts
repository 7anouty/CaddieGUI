import { Coupon, Recu, Client } from "@/interfaces/interfaces";
import { PointsTransactionDTO, FideliteRewardDTO, CouponDTO } from "@/src/types/dto";

export const MOCK_REWARDS: FideliteRewardDTO[] = [
  {
    id: "reward-1",
    label: "Bon d'achat 500 DA",
    description: "Valable sur tout le magasin",
    pointsCost: 500,
    isActive: true,
  },
  {
    id: "reward-2",
    label: "Bon d'achat 1000 DA",
    description: "Valable sur tout le magasin",
    pointsCost: 900,
    isActive: true,
  },
  {
    id: "reward-3",
    label: "Sac de courses réutilisable",
    description: "En coton bio",
    pointsCost: 200,
    isActive: true,
  }
];

export const MOCK_LOYALTY_HISTORY: PointsTransactionDTO[] = [
  {
    id: "trans-1",
    label: "Achat en magasin",
    date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    points: 120,
    type: "EARN"
  },
  {
    id: "trans-2",
    label: "Echange récompense",
    date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
    points: -500,
    type: "REDEEM"
  },
  {
    id: "trans-3",
    label: "Achat en magasin",
    date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
    points: 85,
    type: "EARN"
  }
];

export const MOCK_COUPONS: CouponDTO[] = [
  {
    id: "coupon-1",
    label: "Bon de réduction 500 DA",
    code: "BON500",
    description: "Réduction immédiate",
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
    isActive: true
  }
];

export const MOCK_PURCHASE_HISTORY: Recu[] = [
  {
    id: "recu-1",
    numRecu: "REC-2024-001",
    date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    total: 3500,
    pointsGagnes: 120,
    items: [
      { idProduit: 1, nom: "Coca Cola", quantite: 2, prixUnitaire: 150, prixTotal: 300 },
      { idProduit: 2, nom: "Pain Complet", quantite: 1, prixUnitaire: 45, prixTotal: 45 }
    ],
    sousTotal: 3500,
    reduction: 0,
    pourboire: 0,
    methodePaiement: "Carte de Crédit"
  },
  {
    id: "recu-2",
    numRecu: "REC-2024-002",
    date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
    total: 1200,
    pointsGagnes: 40,
    items: [
      { idProduit: 3, nom: "Pommes Rouges", quantite: 3, prixUnitaire: 320, prixTotal: 960 }
    ],
    sousTotal: 1200,
    reduction: 0,
    pourboire: 0,
    methodePaiement: "Espèces"
  }
];

export const MOCK_SHOPPING_LISTS = [
  {
    idList: "list-1",
    nom: "Courses de la semaine",
    dateISO: new Date().toISOString(),
    items: [
      { id: 1, idProduit: 1, nom: "Coca Cola", quantite: 2 },
      { id: 2, idProduit: 2, nom: "Pain Complet", quantite: 1 }
    ]
  },
  {
    idList: "list-2",
    nom: "Soirée Pizza",
    dateISO: new Date().toISOString(),
    items: [
      { id: 3, idProduit: 3, nom: "Pommes Rouges", quantite: 5 }
    ]
  }
];
