// @doppel:begin block=reservation-settings req=R3,R17 design=bike-share/riding
export const DEFAULT_RESERVATION_MINUTES = 15;

export class ReservationSettings {
  constructor({ dockNetwork }) {
    this.dockNetwork = dockNetwork;
    this.minutesByDock = new Map();
  }

  // @doppel:req R17 -- minutes for a dock; 15 when the dock has no setting
  get(dockId) {
    return this.minutesByDock.get(dockId) ?? DEFAULT_RESERVATION_MINUTES;
  }

  // @doppel:req R17 -- ops set a dock's value: whole number 1 to 120, known dock
  set(dockId, minutes) {
    if (!this.dockNetwork.hasDock(dockId)) return { ok: false, reason: 'unknown dock' };
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) {
      return { ok: false, reason: 'minutes must be a whole number from 1 to 120' };
    }
    this.minutesByDock.set(dockId, minutes);
    return { ok: true, minutes };
  }

  // @doppel:req R17 -- ops clear a dock's value; the default applies again
  clear(dockId) {
    if (!this.dockNetwork.hasDock(dockId)) return { ok: false, reason: 'unknown dock' };
    this.minutesByDock.delete(dockId);
    return { ok: true, minutes: DEFAULT_RESERVATION_MINUTES };
  }
}
// @doppel:end block=reservation-settings
