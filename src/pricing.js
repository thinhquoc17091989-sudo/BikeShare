// @doppel:begin block=pricing req=R4 design=bike-share/riding
export const INCLUDED_MINUTES = 30;
export const CENTS_PER_MINUTE = 15;
export const DAY_CAP_CENTS = 1200;

/**
 * Fare in cents for a ride of `durationMs`, given what the member already paid that day.
 */
export function computeFare({ durationMs, dayTotalCents = 0 }) {
  // @doppel:req R4 -- every started minute counts
  const minutes = Math.max(1, Math.ceil(durationMs / 60000));
  // @doppel:req R4 -- first 30 minutes are included
  const billable = Math.max(0, minutes - INCLUDED_MINUTES);
  const raw = billable * CENTS_PER_MINUTE;
  // @doppel:req R4 -- capped at 12 EUR per member per day
  const room = Math.max(0, DAY_CAP_CENTS - dayTotalCents);
  return Math.min(raw, room);
}
// @doppel:end block=pricing
