export type MetaPurchase = { transaction: string; value: number };

type MetaPixelModule = { purchase: (purchase: MetaPurchase) => Promise<void> };

// One browser + server report per confirmed transaction. The server independently verifies payment
// and both reports use the same event name and transaction ID for Meta deduplication.
export async function trackMetaPurchase(purchase: MetaPurchase): Promise<void> {
  if (!purchase.transaction) return;
  const key = `ps_meta_purchase_${purchase.transaction}`;
  try {
    if (sessionStorage.getItem(key)) return;
    // A purchase blocked by a refusal is not replayed if permission changes later.
    sessionStorage.setItem(key, "1");
  } catch {
    // Storage may be unavailable; Meta still deduplicates by event name + event ID.
  }
  try {
    const mod = (await import(/* @vite-ignore */ "/meta/meta-pixel.js")) as MetaPixelModule;
    await mod.purchase(purchase);
  } catch {
    // Measurement must never interrupt the buyer's confirmation screen.
  }
}
