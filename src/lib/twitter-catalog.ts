import { KITS, PRODUCT_NAME } from "@/lib/cart";

// The extra checkout package is conditional, not a standalone product.
export function twitterCatalogRows() {
  const origin = "https://www.patchsleep.shop";
  return KITS.map((kit) => ({
    id: kit.id,
    title: `${PRODUCT_NAME} - ${kit.title} - ${kit.dose}`,
    description: `${PRODUCT_NAME}, kit com ${kit.title.toLowerCase()} e ${kit.dose.toLowerCase()}.`,
    availability: "in stock",
    condition: "new",
    price: `${kit.price.toFixed(2)} BRL`,
    link: `${origin}/?utm_source=twitter&utm_medium=paid_social&utm_content=${kit.id}#product_form`,
    image_link: `${origin}${kit.image.replace(/\.webp$/, ".jpg")}`,
    brand: PRODUCT_NAME,
  }));
}

export function twitterCatalogCsv() {
  const fields = ["id", "title", "description", "availability", "condition", "price", "link", "image_link", "brand"] as const;
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  return [fields.join(","), ...twitterCatalogRows().map((row) => fields.map((key) => escape(row[key])).join(","))].join("\r\n") + "\r\n";
}