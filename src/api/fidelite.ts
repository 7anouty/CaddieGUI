import api from './client';
import type {
  FideliteSummaryDTO,
  FideliteRewardDTO,
  CouponDTO,
  PointsTransactionDTO,
} from '@/src/types/dto';

export const fideliteApi = {
  getMySummary: () => api.get<FideliteSummaryDTO>('/fidelite/me'),
  listRewards: () => api.get<FideliteRewardDTO[]>('/fidelite/rewards'),
  redeemReward: (rewardId: string) =>
    api.post<CouponDTO>(`/fidelite/rewards/${rewardId}/redeem`),
  listCoupons: (status?: 'ACTIVE' | 'USED' | 'EXPIRED') =>
    api.get<CouponDTO[]>('/fidelite/coupons', { params: status ? { status } : undefined }),
  history: () => api.get<PointsTransactionDTO[]>('/fidelite/history'),
};
