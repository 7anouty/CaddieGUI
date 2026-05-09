import api from "./client";

export interface WeightReading {
  idWeightReading: string;
  idCaddie: string;
  weightKg: number;
  weightGrams: number;
  isStable: boolean;
  capturedAt: string;
}

export interface ScanQrLoginResponse {
  userId: string;
  clientId: string;
  panierId: string;
  customerName: string;
  allergies: string[];
  token: string;
}

export const iotApi = {
  getLatestWeight: async (params?: {
    stableOnly?: boolean;
  }): Promise<WeightReading> => {
    return api.get<WeightReading>(`/iot/weight/cmoa8urxy000434wjtitwr3mj`, {
      params,
    }) as unknown as WeightReading;
  },

  scanQrLogin: async (
    qrCode: string,
    cartDeviceId: string,
  ): Promise<ScanQrLoginResponse> => {
    return api.post("/iot/auth/scan-qr", {
      qrCode,
      cartDeviceId,
    }) as unknown as ScanQrLoginResponse;
  },
};
