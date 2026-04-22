import { MethodeDePaiement, ProduitRecu, Recu } from '@/interfaces/interfaces';

export type DiscountResult =
  | { type: 'percent'; value: number; label: string }
  | { type: 'fixed'; value: number; label: string };

export function resolveCouponDiscount(description: string): DiscountResult | null {
  if (!description) return null;
  const pct = description.match(/(\d+)%/);
  if (pct) return { type: 'percent', value: parseInt(pct[1]), label: description };
  const pts = description.match(/(\d+)\s*pts/);
  if (pts) return { type: 'fixed', value: parseInt(pts[1]) * 0.5, label: description };
  return { type: 'percent', value: 10, label: description };
}

export type CashierCartItem = {
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
};

export function buildPurchaseRecord(params: {
  items: CashierCartItem[];
  couponCode?: string;
  discountPercent: number;
  tip: number;
  paymentMethod: MethodeDePaiement;
  fromSmartCart: boolean;
}): Recu {
  const subtotal = params.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const discountAmount = Math.round(subtotal * (params.discountPercent / 100));
  const afterDiscount = subtotal - discountAmount;
  const total = Math.round(afterDiscount + params.tip);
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
    reduction: discountAmount,
    codeCoupon: params.couponCode,
    pourboire: params.tip,
    total,
    pointsGagnes: pointsEarned,
    methodePaiement: params.paymentMethod,
    source: params.fromSmartCart ? 'Caddie Intelligent' : 'Caisse',
  } as Recu;
}
