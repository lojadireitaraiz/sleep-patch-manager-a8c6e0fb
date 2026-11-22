import { describe, expect, it } from "vitest";
import { injectGoogleTag, GA_ID } from "@/lib/google-tag";
import { servePage } from "@/lib/static-page";

describe("Google Analytics tag", () => {
  it("uses the store's Analytics id G-J3S2CR67JN", () => {
    expect(GA_ID).toBe("G-J3S2CR67JN");
  });

  it("puts the tag right after <head>", () => {
    const out = injectGoogleTag('<html><head lang="x"><title>t</title></head><body><p>x</p></body></html>');
    expect(out.indexOf("G-J3S2CR67JN")).toBeLessThan(out.indexOf("<title>"));
  });

  it("never loads the tag twice", () => {
    const once = injectGoogleTag("<head></head><body></body>");
    expect(injectGoogleTag(once)).toBe(once);
  });

  it("store pages load Analytics directly and no Tag Manager container", async () => {
    const html = await (await servePage("index")).text();
    expect(html.match(/<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-J3S2CR67JN"><\/script>/g)).toHaveLength(1);
    expect(html).not.toMatch(/GTM-[A-Z0-9]+/);
    expect(html).not.toContain("gtm.js");
  });
});
