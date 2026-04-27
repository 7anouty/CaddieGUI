export type Poste = 'Agent de sécurité' | 'Caissier' | 'Responsable de rayon';

export type MethodeDePaiement = 'Carte de Crédit' | 'Espèces';

export type TypeNotif = 'Succes' | 'Echec' | 'Info';

export type TypeOffre = 'Promotion' | 'Reduction';

export type CategorieProduit =
  | 'Produits Laitiers'
  | 'Boulangerie'
  | 'Boucherie'
  | 'Fruits et Légumes'
  | 'Boissons'
  | 'Épicerie'
  | 'Snack'
  | 'Surgelés';

export type PreferenceAlimentaire = 'Bio' | 'Végétarien' | 'Sans colorant' | 'Sans arôme' | 'Vegan';
export type Event = 'NORMAL' | 'RAMADAN' | 'AID_EL_FITR' | 'VENDREDI';
export type Alergene = 'Gluten' | 'Lactose' | 'Sucre' | 'Noix' | 'Soja' | 'Poisson';

export type Composant = 'Eau' | 'Sucre' | 'Sel' | 'Farine de blé' | 'Huile végétale' | 'Lait' | 'Beurre' | "Œufs" | "arome" | "gelatine" | "farine" | "gluten";
export type Emplacement = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9';

export type StatusCoupon = 'active' | 'used';

export type ProduitRecu = {
  idProduit: number;
  nom: string;
  quantite: number;
  prixUnitaire: number;
  prixTotal: number;
};

export interface Recu {
  id: string;
  date: string;
  items: ProduitRecu[];
  sousTotal: number;
  reduction: number;
  codeCoupon?: string;
  pourboire: number;
  total: number;
  pointsGagnes: number;
  methodePaiement: MethodeDePaiement;
  source?: 'Caddie Intelligent' | 'Caisse';
  economiesCourse?: number; // Calculated by backend, marked for display
}
export interface Coupon {
  id: string;
  code: string;
  percentageReduction?: number;
  description: string;
  coutPoints: number;
  status: StatusCoupon;
  createdAt: string;
  expiresAt: string | undefined;
  usedAt?: string;
}

export type EntreePoints = {
  icone?: any;
  libelle: string;
  dateISO: string;
  pts: number;
};

export type ItemListe = {
  id: number;
  idProduit: number;
  nom: string;
  quantite: number;
};

export interface ListeAchat {
  idList: string;
  nom: string;
  dateISO: string;
  items: ItemListe[];
}

export type Favori = {
  id: number;
  icone?: any;
  nom: string;
  prix: string;
  categorie: string;
  couleurCategorie?: string;
  bgCategorie?: string;
  note?: number;
  nbNotes?: number;
};

export interface Utilisateur {
  idUtilisateur: string;
  nom: string;
  prenom: string;
  points: number;
  email: string;
  numTelephone: string;
  username: string;
  password: string; // hashed
  role: 'client' | 'employe';
  createdAt: string;
  updatedAt: string;
  avis?: Record<string, number>;
}

export interface Client extends Utilisateur {
  idClient: string;
  points: number;
  listeAchats?: ListeAchat[];
  methodePaiement?: MethodeDePaiement;
  favoris?: Produit[];
  Coupons?: Coupon[];
  purchaseHistory?: Recu[];
  preferences?: PreferenceAlimentaire[];
  allergies?: Alergene[];
  cartePaiement?: CartePaiement;
  walletBalance?: number;
}

export interface CartePaiement {
  lastFour: string;
  brand: string;
  expiryMonth: string;
  expiryYear: string;
  // CVV is not stored
}

export interface Employe extends Utilisateur {
  idEmploye: string;
  poste: Poste;
}

export interface Produit {
  idProduit: number;
  nomProduit: string;
  barcode: string;
  prix: number;
  image: string;
  instock: boolean;
  quantite: number;
  poids: number;
  rayon: string;
  categorie: CategorieProduit;
  noteGenerale: number;
  ingredients: Composant[];
  event: Event;
}
export interface Caddie {
  idCaddie: string;
  dateCreation: string;
}

export type StatutPanier = 'ouvert' | 'valide' | 'termine' | 'annule';

export interface Panier {
  idPanier: string;
  poidsTotal: number;
  isEmpty: boolean;
  dateCreation: string;
  statut: StatutPanier;
  idClient?: string;
}

export interface ProduitPanier {
  idProduitPanier: string;
  idProduit: number;
  qte: number;
  prixUnitaire: number;
  idPanier: string;
}

export interface Offre {
  idOffre: string;
  dateDebut: string;
  dateFin: string;
  tauxReduction?: number;
  prixPromo?: number;
  typeOffre?: TypeOffre;
}

export interface Recommendation {
  idRec: string;
  scoreAffinite: number;
  dateGeneration: string;
  estConsulte: boolean;
  resume?: string;
  idClient?: string;
}

export interface Notification {
  idNotif: string;
  titre: string;
  contenu: string;
  type: TypeNotif;
  dateNotif: string;
  estLue: boolean;
}

/* Junction tables / relations */
export interface RecommandationProduit {
  idRec: string;
  idProduit: number;
}

export interface NotificationOffre {
  idNotif: string;
  idOffre: string;
}

export interface RecuPanier {
  idRecu: string;
  idPanier: string;
}

export interface PanierClient {
  idPanier: string;
  idClient: string;
}

export interface ProduitOffre {
  idProduit: number;
  idOffre: string;
}

export interface ClientCaddie {
  idClient: string;
  idCaddie: string;
}

export interface ClientListeAchat {
  idClient: string;
  idList: string;
}

export interface RecommandationClient {
  idRec: string;
  idClient: string;
}

export interface NotificationClient {
  idNotif: string;
  idClient: string;
}

export interface ClientProduit {
  idClient: string;
  idProduit: number;
  note?: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  erreur?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  parPage: number;
}