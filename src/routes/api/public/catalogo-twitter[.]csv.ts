import { createFileRoute } from "@tanstack/react-router";
import { twitterCatalogCsv } from "@/lib/twitter-catalog";

function catalogResponse(head = false) {
  return new Response(head ? null : twitterCatalogCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="catalogo-twitter.csv"',
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const Route = createFileRoute("/api/public/catalogo-twitter.csv")({
  server: {
    handlers: {
      GET: () => catalogResponse(),
      HEAD: () => catalogResponse(true),
    },
  },
});