import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { twitterCatalogCsv, twitterCatalogRows } from "@/lib/twitter-catalog";

describe("Twitter catalog", () => {
  it("exports every standalone kit at its current purchase price", () => {
    expect(twitterCatalogRows().map(({ id, price }) => [id, price])).toEqual([
      ["kit-1", "59.00 BRL"],
      ["kit-2", "97.00 BRL"],
      ["kit-3", "127.00 BRL"],
    ]);
  });

  it("provides real public images and a purchase link for each kit", () => {
    for (const row of twitterCatalogRows()) {
      const image = new URL(row.image_link);
      expect(image.origin).toBe("https://www.patchsleep.shop");
      expect(existsSync(`public${image.pathname}`)).toBe(true);
      expect(new URL(row.link).hash).toBe("#product_form");
      expect(new URL(row.link).searchParams.get("utm_content")).toBe(row.id);
    }
  });

  it("returns a CSV with all required product columns and three records", () => {
    const lines = twitterCatalogCsv().trim().split("\r\n");
    expect(lines[0]).toBe("id,title,description,availability,condition,price,link,image_link,brand");
    expect(lines).toHaveLength(4);
  });
});