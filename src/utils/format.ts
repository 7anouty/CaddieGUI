/**
 * Formats a number as Algerian Dinar (DA)
 * @param amount The number to format
 * @returns Formatted string (e.g., "1 250 DA")
 */
export function formatDA(amount: number): string {
    return `${Math.round(amount).toLocaleString("fr-FR")} DA`;
}

/**
 * Formats a date to French locale string
 * @param date The date to format
 * @returns Formatted date string (e.g., "5 mai 2026")
 */
export function formatDate(date: Date): string {
    return date.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}
