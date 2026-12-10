/** Dates are stored in UTC and always displayed in Africa/Lagos. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(
    new Date(iso),
  );
}

export function formatNaira(amount: number | string | null): string {
  if (amount === null || amount === undefined) return "Not quoted yet";
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(Number(amount));
}
