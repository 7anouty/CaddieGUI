import api from './client';

export interface LoyaltySummary {
  totalPoints: number;
  currentDiscount: number;
  nextTierPoints: number | null;
  pointsNeeded: number | null;
  discountTiers: Array<{ points: number; discount: number }>;
}

export interface PointsTransaction {
  id: string;
  type: 'EARN' | 'SPEND' | 'ADJUST';
  points: number;
  balanceAfter: number;
  source: string;
  refId: string | null;
  createdAt: string;
}

export interface DiscountResult {
  pointsSpent: number;
  discountPercent: number;
  remainingPoints: number;
}

export const fideliteApi = {
  /** GET /fidelite/me*/
  getMySummary: (): Promise<LoyaltySummary> =>
    api.get('/fidelite/me') as unknown as Promise<LoyaltySummary>,

  /** GET /fidelite/history */
  history: (): Promise<PointsTransaction[]> =>
    api.get('/fidelite/history') as unknown as Promise<PointsTransaction[]>,

  /**POST /fidelite/apply-discount */

  applyDiscount: (
    idPanier: string,
    pointsToUse: number,
  ): Promise<DiscountResult> =>
    api.post('/fidelite/apply-discount', {
      idPanier,
      pointsToUse,
    }) as unknown as Promise<DiscountResult>,
};