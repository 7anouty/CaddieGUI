import api from "./client";

// Derive current season and event the same way the backend does,
// so we always pass at least one scoring signal even for new users
// with an empty basket — otherwise totalWeight=0 and backend returns [].
function getCurrentSeasonAndEvent(): {
  active_season: string;
  active_event: string;
} {
  const now = new Date();
  const month = now.getMonth(); // 0-based
  const day = now.getDate();
  const dow = now.getDay();

  let active_season: string;
  if (month >= 2 && month <= 4) active_season = "spring";
  else if (month >= 5 && month <= 7) active_season = "summer";
  else if (month >= 8 && month <= 10) active_season = "fall";
  else active_season = "winter";

  let active_event = "normal";
  if (dow === 5) active_event = "vendredi";
  if (month === 2 || month === 3) active_event = "ramadan";
  if (month === 3 && day >= 8 && day <= 12) active_event = "aid";

  return { active_season, active_event };
}

export const recommandationsApi = {
  getMine: () => api.get("/recommandations/me"),

  getById: (id: string) => api.get(`/recommandations/${id}`),

  markConsulted: (id: string) =>
    api.patch(`/recommandations/${id}`, { estConsulte: true }),

  listProducts: (recId: string) =>
    api.get(`/recommandations/${recId}/products`),

  // Always pass season+event so the backend has at least one scoring
  // signal even when basket is empty and the user has no embedding.
  triggerForPanier: (idPanier: string, params?: any) => {
    const context = getCurrentSeasonAndEvent();
    return api.get(`/recommandations/trigger/panier/${idPanier}`, {
      params: { ...context, ...params },
    });
  },

  triggerOnLogin: (clientId: string) => {
    const context = getCurrentSeasonAndEvent();
    return api.post("/recommandations/trigger", {
      client_id: clientId,
      basket_ids: [],
      k: 7,
      ...context,
    });
  },

  // Trigger product-page "you might also like" recommendations.
  // Passes the viewed product as the basket so the 30% basket-similarity
  // signal scores the entire catalog by embedding-distance to this product.
  // Combined with the user's collaborative + content signals this gives
  // genuine per-product recommendations that change on every page.
  triggerForProduct: (clientId: string, productId: string) => {
    const context = getCurrentSeasonAndEvent();
    return api.post("/recommandations/trigger", {
      client_id: clientId,
      basket_ids: [productId],
      k: 10,
      ...context,
    });
  },
};