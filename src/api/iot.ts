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
    idCaddie = "cmoa8urxy000434wjtitwr3mj",
    params?: { stableOnly?: boolean },
  ) => {
    const res = await api.get(`/iot/weight/${idCaddie}`, { params });
    console.log(res.data)
    return res.data.data;
  },
};
