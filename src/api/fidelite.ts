import api from './client';
import type {
  FideliteSummaryDTO,
  FideliteRewardDTO,
  PointsTransactionDTO,
} from '@/src/types/dto';

export const fideliteApi = {
  getMySummary: () => api.get<FideliteSummaryDTO>('/fidelite/me'),
  listRewards: () => api.get<FideliteRewardDTO[]>('/fidelite/rewards'),
  history: () => api.get<PointsTransactionDTO[]>('/fidelite/history'),
};
