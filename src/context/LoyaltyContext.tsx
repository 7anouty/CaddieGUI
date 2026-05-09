import { fideliteApi, type DiscountResult, type PointsTransaction } from "@/src/api/fidelite";
import { useUserContext } from "@/src/context/UserContext";
import type {
  FideliteRewardDTO,
} from "@/src/types/dto";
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
  currentDiscount: number;       // current tier discount %, e.g. 5
  nextTierPoints: number | null; // points needed to reach next tier
  pointsNeeded: number | null;
  discountTiers: Array<{ points: number; discount: number }>;
  rewards: RewardWithAfford[];
  coupons: any[];
  pointsHistory: PointsTransaction[];
  isLoading: boolean;
  refreshLoyalty: () => Promise<void>;
  addPoints: (amount: number) => Promise<void>;
  addPurchaseRecord: (record: { pointsGagnes?: number }) => Promise<void>;
  applyDiscount: (idPanier: string, pointsToUse: number) => Promise<DiscountResult>;
};

export const LoyaltyCtx = createContext<LoyaltyContextType | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function LoyaltyProvider({
  children,
  isAuthenticated,
  clientPoints,
}: {
  children: ReactNode;
  isAuthenticated: boolean;
  clientPoints: number;
}) {
  const [points, setPoints] = useState(0);
  const [currentDiscount, setCurrentDiscount] = useState(0);
  const [nextTierPoints, setNextTierPoints] = useState<number | null>(null);
  const [pointsNeeded, setPointsNeeded] = useState<number | null>(null);
  const [discountTiers, setDiscountTiers] = useState<Array<{ points: number; discount: number }>>([]);
  const [rewards, setRewards] = useState<RewardWithAfford[]>([]);
  const [coupons] = useState<any[]>([]);
  const [pointsHistory, setPointsHistory] = useState<PointsTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const prevAuthRef = useRef(false);
  const { client, addPoints: addPointsToUser } = useUserContext();

  // Sync points from UserContext's client when it changes
  useEffect(() => {
    setPoints(clientPoints);
  }, [clientPoints]);

  // Fetch all loyalty data from backend
  const fetchAll = useCallback(async () => {
    setIsLoading(true);

    try {
      // GET /fidelite/me — returns LoyaltySummary with tier data
      const summary = await fideliteApi.getMySummary();
      setPoints(summary.totalPoints);
      setCurrentDiscount(summary.currentDiscount);
      setNextTierPoints(summary.nextTierPoints);
      setPointsNeeded(summary.pointsNeeded);
      setDiscountTiers(summary.discountTiers ?? []);
    } catch {
      // Network error — keep stale state
    }

    try {
      // GET /fidelite/history — returns PointsTransaction[] ledger
      const history = await fideliteApi.history();
      if (Array.isArray(history)) {
        setPointsHistory(history);
      }
    } catch {
      // Network error — keep stale state
    }

    setIsLoading(false);
  }, []);

  // Fetch loyalty data when auth state becomes authenticated
  useEffect(() => {
    if (isAuthenticated && !prevAuthRef.current) {
      fetchAll();
    }

    if (!isAuthenticated) {
      setPoints(0);
      setCurrentDiscount(0);
      setNextTierPoints(null);
      setPointsNeeded(null);
      setDiscountTiers([]);
      setRewards([]);
      setPointsHistory([]);
    }

    prevAuthRef.current = isAuthenticated;
  }, [isAuthenticated, fetchAll]);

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

  // ── Apply points discount to a panier ────────────────────────────────────

  const applyDiscount = useCallback(
    async (idPanier: string, pointsToUse: number): Promise<DiscountResult> => {
      const result = await fideliteApi.applyDiscount(idPanier, pointsToUse);
      // Optimistically update local points so the UI reflects the spend
      // immediately; the next refreshLoyalty() will confirm from the server.
      setPoints(result.remainingPoints);
      return result;
    },
    [],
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
        points, currentDiscount, nextTierPoints, pointsNeeded,
        discountTiers,
        rewards,
        coupons,
        pointsHistory,
        isLoading,
        refreshLoyalty,
        addPoints,
        addPurchaseRecord,
        applyDiscount,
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