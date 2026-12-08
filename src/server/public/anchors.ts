/**
 * Key anchors of the precinct, as named in the About copy: Timor GAP E.P.,
 * the banks, the telcos, the Food Court and Timor-Leste's first Burger King.
 * Slugs match the seed; any slug that does not exist (yet) is simply skipped.
 */
export const ANCHOR_SLUGS = [
  "timor-gap-e-p",
  "burger-king",
  "timor-plaza-food-court",
  "bnu-cgd-bank-atm",
  "anz-bank-atm",
  "bank-mandiri-atm",
  "bnctl-bank-atm",
  "bank-bri",
  "timor-telecom-store",
  "telemor-store",
  "telkomcel-store",
] as const;
