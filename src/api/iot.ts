import api from "./client";

export interface WeightReading {
  idWeightReading: string;
  idCaddie: string;
  weightKg: number;
  weightGrams: number;
  isStable: boolean;
  capturedAt: string;
}

export const iotApi = {
  getLatestWeight: async (
    idCaddie: string,
    params?: { stableOnly?: boolean },
  ): Promise<WeightReading> => {
    return api.get<WeightReading>(`/iot/weight/${idCaddie}`, { params }) as unknown as WeightReading;
  },
  scanQrLogin: async (qrCode: string, cartDeviceId: string) => {
    return api.post('/iot/auth/scan-qr', { qrCode, cartDeviceId });
  },
};