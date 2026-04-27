import { fideliteApi } from "@/src/api/fidelite";
import type {
  CouponDTO,
  FideliteRewardDTO,
  PointsTransactionDTO,
} from "@/src/types/dto";
import { MOCK_REWARDS, MOCK_LOYALTY_HISTORY, MOCK_COUPONS } from "@/src/data/mockUserData";
import { useUserContext } from "@/src/context/UserContext";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type RewardWithAfford = FideliteRewardDTO & { canRedeem: boolean };

export type LoyaltyContextType = {
  points: number;
  rewards: RewardWithAfford[];
  coupons: CouponDTO[];
  pointsHistory: PointsTransactionDTO[];
  isLoading: boolean;
  redeemReward: (
    rewardId: string,
  ) => Promise<{ error?: string; coupon?: CouponDTO }>;
  refreshLoyalty: () => Promise<void>;
  addPoints: (amount: number) => Promise<void>;
  addPurchaseRecord: (record: { pointsGagnes?: number }) => Promise<void>;
};

export const LoyaltyCtx = createContext<LoyaltyContextType | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function LoyaltyProvider({
  children,
  isAuthenticated,
  isOfflineDemo,
  clientPoints,
}: {
  children: ReactNode;
  isAuthenticated: boolean;
  isOfflineDemo: boolean;
  clientPoints: number;
}) {
  const [points, setPoints] = useState(0);
  const [rewards, setRewards] = useState<RewardWithAfford[]>([]);
  const [coupons, setCoupons] = useState<CouponDTO[]>([]);
  const [pointsHistory, setPointsHistory] = useState<PointsTransactionDTO[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const prevAuthRef = useRef(false);
  const { client, addPoints: addPointsToUser } = useUserContext();

  // Sync points and mock data from UserContext's client when it changes
  useEffect(() => {
    if (isOfflineDemo && typeof client?.points === "number") {
      setPoints(client.points);
      // Populate mock data for demo
      setRewards(MOCK_REWARDS.map(r => ({ ...r, canRedeem: r.pointsCost <= client.points })));
      setCoupons(MOCK_COUPONS);
      setPointsHistory(MOCK_LOYALTY_HISTORY);
    } else {
      setPoints(clientPoints);
    }
  }, [clientPoints, client?.points, isOfflineDemo]);

  // Fetch all loyalty data from backend
  const fetchAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const summary = (await fideliteApi.getMySummary()) as unknown as Record<
        string,
        unknown
      >;
      if (summary && typeof summary.points === "number") {
        setPoints(summary.points);
      }
      // Compute canRedeem locally from current points
      if (summary && Array.isArray(summary.rewards)) {
        const rewardsWithAfford = (summary.rewards as FideliteRewardDTO[]).map(
          (r) => ({
            ...r,
            canRedeem:
              r.pointsCost <=
              (typeof summary.points === "number" ? summary.points : points),
          }),
        );
        setRewards(rewardsWithAfford);
      }
    } catch {
      // Network error -- keep local state, try rewards separately
      try {
        const rewardsData = (await fideliteApi.listRewards()) as unknown;
        if (Array.isArray(rewardsData)) {
          const rewardsWithAfford = (rewardsData as FideliteRewardDTO[]).map(
            (r) => ({
              ...r,
              canRedeem: r.pointsCost <= points,
            }),
          );
          setRewards(rewardsWithAfford);
        }
      } catch {
        // Offline -- keep stale rewards
      }
    }

    try {
      const couponsData = (await fideliteApi.listCoupons()) as unknown;
      if (Array.isArray(couponsData)) {
        setCoupons(couponsData as CouponDTO[]);
      }
    } catch {
      // Network error -- keep local state
    }

    try {
      const history = (await fideliteApi.history()) as unknown;
      if (Array.isArray(history)) {
        setPointsHistory(history as PointsTransactionDTO[]);
      }
    } catch {
      // Network error -- keep local state
    }
    setIsLoading(false);
  }, []);

  // Fetch loyalty data when auth state becomes authenticated
  useEffect(() => {
    if (isAuthenticated && !prevAuthRef.current && !isOfflineDemo) {
      fetchAll();
    }

    if (!isAuthenticated) {
      setPoints(0);
      setRewards([]);
      setCoupons([]);
      setPointsHistory([]);
    }

    prevAuthRef.current = isAuthenticated;
  }, [isAuthenticated, isOfflineDemo, fetchAll]);

  // ── Redeem reward via backend API ─────────────────────────────────────────

  const redeemReward = useCallback(
    async (
      rewardId: string,
    ): Promise<{ error?: string; coupon?: CouponDTO }> => {
      try {
        const coupon = (await fideliteApi.redeemReward(
          rewardId,
        )) as unknown as CouponDTO;
        // Refresh all data to get updated points and coupons
        await fetchAll();
        return { coupon };
      } catch (err: unknown) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        const msg = axiosErr.response?.data?.message ?? "Echec de l'echange.";
        return { error: msg };
      }
    },
    [fetchAll],
  );

  // ── Refresh loyalty data (for pull-to-refresh) ───────────────────────────

  const refreshLoyalty = useCallback(async () => {
    await fetchAll();
  }, [fetchAll]);

  // ── Add points (local update; backend handles via transactions) ───────────

  const addPoints = useCallback(async (amount: number): Promise<void> => {
    setPoints((prev) => prev + amount);
    if (addPointsToUser) await addPointsToUser(amount);
  }, [addPointsToUser]);

  // ── Track purchase points (local state update) ────────────────────────────

  const addPurchaseRecord = useCallback(
    async (record: { pointsGagnes?: number }): Promise<void> => {
      if (record.pointsGagnes) {
        setPoints((prev) => prev + record.pointsGagnes!);
        if (addPointsToUser) await addPointsToUser(record.pointsGagnes!);
      }
    },
    [addPointsToUser],
  );

  return (
    <LoyaltyCtx.Provider
      value={{
        points,
        rewards,
        coupons,
        pointsHistory,
        isLoading,
        redeemReward,
        refreshLoyalty,
        addPoints,
        addPurchaseRecord,
      }}
    >
      {children}
    </LoyaltyCtx.Provider>
  );
}

export function useLoyaltyContext() {
  const ctx = useContext(LoyaltyCtx);
  if (!ctx)
    throw new Error(
      "useLoyaltyContext doit etre utilise dans un LoyaltyProvider",
    );
  return ctx;
}
