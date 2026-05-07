import api from "./client";

export interface NotificationDTO {
    idNotif: string;
    idClient: string;
    titre: string;
    contenu: string;
    dateNotif: string;
    estLue: boolean;
    idOffre: string | null;
}

export const notificationsApi = {
    // GET /notifications/me — current client's notifications
    getMine: () => api.get("/notifications/me"),
};