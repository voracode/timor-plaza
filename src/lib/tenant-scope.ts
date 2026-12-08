/** Which directory a tenant belongs to, from its type (decides the detail-page URL). */
export function scopeOfTenant(tenantType: string): "stores" | "corporate" {
  return tenantType === "CORPORATE" || tenantType === "EMBASSY" ? "corporate" : "stores";
}
