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

// Returns display label for a composant enum value
export function getComposantLabel(composant: string): string {
  return COMPOSANT_LABELS[composant.toUpperCase()] || composant;
}
