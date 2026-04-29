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

    getLatestWeight: (idCaddie = 'cmoa8urxy000434wjtitwr3mj', params?: { idProduit?: string; stableOnly?: boolean }) =>
        api.get<WeightReading>(`/iot/weight/${idCaddie}`, { params },),
}