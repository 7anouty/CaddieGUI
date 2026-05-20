import i18n from "../i18n";

// Backend Composants enum values and their display labels
export const COMPOSANT_LABELS: Record<string, string> = {
  EAU: "Eau",
  SUCRE: "Sucre",
  AROME: "Arome",
  COLORANT: "Colorant",
};

// All available composants for the allergen settings screen
export const ALL_COMPOSANTS = Object.keys(COMPOSANT_LABELS);

export interface AllergenCheckResult {
  status: "safe" | "warning" | "unknown";
  matchingIngredients: string[];
}

// Checks product ingredients against user's allergen profile
export function checkAllergens(
  productIngredients: string[],
  userAllergies: string[],
): AllergenCheckResult {
  if (!productIngredients.length) {
    return { status: "unknown", matchingIngredients: [] };
  }

  if (!userAllergies.length) {
    return { status: "safe", matchingIngredients: [] };
  }

  const normalizedAllergies = userAllergies.map((a) => a.toUpperCase());
  const matching = productIngredients.filter((ingredient) =>
    normalizedAllergies.includes(ingredient.toUpperCase()),
  );

  if (matching.length > 0) {
    return { status: "warning", matchingIngredients: matching };
  }

  return { status: "safe", matchingIngredients: [] };
}

// Checks product using raw ingredientKeys for fully language-agnostic robust matching
export function checkProductAllergens(
  product: any,
  userAllergies: string[],
): AllergenCheckResult {
  if (!product) {
    return { status: "safe", matchingIngredients: [] };
  }

  if (!userAllergies || !userAllergies.length) {
    return { status: "safe", matchingIngredients: [] };
  }

  // Normalize user allergies to backend uppercase keys
  const userAllergyKeys = userAllergies.map((a) => {
    const upper = a.toUpperCase();
    if (upper === "LACTOSE") return "LAIT"; // Lactose is stored/mapped as LAIT in backend
    return upper;
  });

  // 1. Direct check using raw ingredient keys (completely language-agnostic!)
  const productIngredientKeys = (product.ingredientKeys || []).map((k: string) => k.toUpperCase());

  if (productIngredientKeys.length > 0) {
    const matchingKeys = productIngredientKeys.filter((k: string) =>
      userAllergyKeys.includes(k),
    );

    if (matchingKeys.length > 0) {
      return {
        status: "warning",
        matchingIngredients: matchingKeys,
      };
    }
    return { status: "safe", matchingIngredients: [] };
  }

  // 2. Fallback check using translated ingredients list (in case raw keys are empty)
  const productIngredients = product.ingredients || [];
  if (!productIngredients.length) {
    return { status: "unknown", matchingIngredients: [] };
  }

  const matching = productIngredients.filter((ingredient: string) => {
    const normIng = ingredient.toUpperCase();
    return userAllergyKeys.some((allergyKey) => {
      // Direct key match
      if (normIng === allergyKey) return true;
      // Multi-lingual translations check
      const translationKeys = ["en", "fr", "ar"].map((lng) =>
        i18n.t(`ingredients.${allergyKey}`, { lng })?.toUpperCase()
      );
      return translationKeys.includes(normIng);
    });
  });

  if (matching.length > 0) {
    return {
      status: "warning",
      matchingIngredients: matching.map((m) => {
        // Find corresponding backend key for display purposes
        return userAllergyKeys.find((allergyKey) => {
          const translationKeys = ["en", "fr", "ar"].map((lng) =>
            i18n.t(`ingredients.${allergyKey}`, { lng })?.toUpperCase()
          );
          return normIng === allergyKey || translationKeys.includes(m.toUpperCase());
        }) || m;
      }),
    };
  }

  return { status: "safe", matchingIngredients: [] };
}

// Returns display label for a composant enum value
export function getComposantLabel(composant: string): string {
  return COMPOSANT_LABELS[composant.toUpperCase()] || composant;
}
