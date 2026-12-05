import { screenStatus } from "@/lib/vizzionpay";

export type PaidTransaction = { status: string; amount: number | null; eventTime: number };

export function unwrapTransaction(data: any): any {
  if (Array.isArray(data)) return data[0];
  if (data?.data && typeof data.data === "object") return Array.isArray(data.data) ? data.data[0] : data.data;
  return data;
}

function numericAmount(t: any): number | null {
  // VizzionPay documents monetary fields in reais, not cents.
  for (const key of ["amount", "value", "total"]) {
    const value = Number(t?.[key]);
    if (Number.isFinite(value) && value > 0 && value <= 1_000_000) return Math.round(value * 100) / 100;
  }
  return null;
}

function unixSeconds(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const seconds = value > 10_000_000_000 ? Math.floor(value / 1000) : Math.floor(value);
    return seconds > 0 ? seconds : null;
  }
  if (typeof value !== "string" || !value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

// Payment remains persisted at VizzionPay. We use its paid/updated timestamp when available;
// otherwise the time at which our server confirmed the stored transaction is the confirmation time.
export function readPaidTransaction(data: any, now = Date.now()): PaidTransaction {
  const t = unwrapTransaction(data);
  let eventTime: number | null = null;
  for (const key of ["paidAt", "paymentDate", "approvedAt", "updatedAt", "updated_at", "createdAt", "created_at"]) {
    eventTime = unixSeconds(t?.[key]);
    if (eventTime) break;
  }
  const nowSeconds = Math.floor(now / 1000);
  if (!eventTime || eventTime > nowSeconds + 300) eventTime = nowSeconds;
  return { status: screenStatus(t?.status ?? t?.transactionStatus), amount: numericAmount(t), eventTime };
}
