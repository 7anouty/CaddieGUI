import { MethodeDePaiement, ProduitRecu, Recu } from '@/interfaces/interfaces';

export type CashierCartItem = {
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
};

export function buildPurchaseRecord(params: {
  items: CashierCartItem[];
  tip: number;
  paymentMethod: MethodeDePaiement;
  fromSmartCart: boolean;
}): Recu {
  const subtotal = params.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const total = Math.round(subtotal + params.tip);
  const pointsEarned = Math.floor(total / 10);

  const purchaseItems: ProduitRecu[] = params.items.map(i => ({
    idProduit: Number(i.productId) || 0,
    nom: i.name,
    quantite: i.qty,
    prixUnitaire: i.unitPrice,
    prixTotal: i.unitPrice * i.qty,
  }));

  return {
    id: `txn_${Date.now().toString()}`,
    date: new Date().toISOString(),
    items: purchaseItems,
    sousTotal: subtotal,
    qty: params.items.reduce((s, it) => s + it.qty, 0),
    reduction: 0,
    pourboire: params.tip,
    total,
    pointsGagnes: pointsEarned,
    methodePaiement: params.paymentMethod,
    source: params.fromSmartCart ? 'Caddie Intelligent' : 'Caisse',
  } as Recu;
}
