// @doppel:begin block=billing req=R4,R5 design=bike-share/riding
import { computeFare } from './pricing.js';

/** Payment gateway client: POSTs the charge as JSON over HTTPS to PAYMENT_GATEWAY_URL. */
export function createHttpGateway(url = process.env.PAYMENT_GATEWAY_URL) {
  return {
    async charge({ card, amountCents, rideId }) {
      if (!url) throw new Error('PAYMENT_GATEWAY_URL is not set');
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ card, amountCents, currency: 'EUR', reference: rideId }),
      });
      if (!res.ok) throw new Error(`gateway answered ${res.status}`);
    },
  };
}

export class Billing {
  constructor({ gateway = createHttpGateway() } = {}) {
    this.gateway = gateway;
    this.accounts = new Map();
  }

  registerMember(memberId, card) {
    this.accounts.set(memberId, { card, dayTotals: new Map() });
  }

  hasCard(memberId) {
    return Boolean(this.accounts.get(memberId)?.card);
  }

  // @doppel:req R4,R5 -- fare from Pricing, charged to the card when the ride ends
  async chargeRide({ memberId, rideId, startedAt, endedAt }) {
    const account = this.accounts.get(memberId);
    if (!account) return { charged: false, fareCents: 0, reason: 'unknown member' };
    const day = new Date(endedAt).toISOString().slice(0, 10);
    const dayTotalCents = account.dayTotals.get(day) ?? 0;
    const fareCents = computeFare({ durationMs: endedAt - startedAt, dayTotalCents });
    if (fareCents === 0) return { charged: true, fareCents };
    try {
      await this.gateway.charge({ card: account.card, amountCents: fareCents, rideId });
    } catch (err) {
      return { charged: false, fareCents, reason: err.message };
    }
    account.dayTotals.set(day, dayTotalCents + fareCents);
    return { charged: true, fareCents };
  }
}
// @doppel:end block=billing
