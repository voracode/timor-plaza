# Logo registry

```
brand/       Timor Plaza identity
stores/      Retail & dining tenants   → <tenant-slug>.(svg|png|webp)
corporate/   Offices & embassies       → <tenant-slug>.(svg|png|webp)
```

## Adding / replacing tenant logos

1. Name the file after the tenant's **slug** (see `prisma/seed-data/*.ts`), e.g.
   `stores/burger-king.svg`, `corporate/timor-gap-e-p.png`.
2. Prefer SVG; otherwise PNG/WebP at ≥ 600 px on the long edge with a transparent
   or white background. Max 5 MB.
3. Run `npm run db:seed` — the seed is idempotent and links any logo file it finds
   to the matching tenant (`logoUrl`). Tenants without a file simply render the
   initials placeholder.

In production, use **Admin → Tenants → Bulk Logo Uploader** (Phase 4) instead; it
stores files in the configured storage bucket.

## Brand files

| File | Notes |
| :--- | :--- |
| `brand/timor-plaza-mark.svg` | Vector grid mark (colours sampled from the supplied artwork). Works on light and dark backgrounds. |
| `brand/timor-plaza-logo.webp` | Full "TIMOR PLAZA + mark" lock-up as supplied (2000 × 809, white background — light backgrounds only). |
| `brand/timor-plaza-mark-raster.jpg` | Original raster of the mark, kept for reference. |

> A vector version of the wordmark lock-up (with a light and a dark variant) still
> needs to come from the brand team. Until then the UI composes the SVG mark with
> live text.
