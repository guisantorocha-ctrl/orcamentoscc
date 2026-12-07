/** Logistics is an exclusive role so drivers never inherit office access. */
export function isDriverOnly(roles: readonly string[]): boolean {
  return roles.length > 0 && roles.every(role => role === 'motorista');
}
/** Confirmed quantity cannot exceed the dispatched quantity. Zero means not collected. */
export function validDriverQuantity(actual: number, planned: number): boolean {
  return Number.isFinite(actual) && actual >= 0 && actual <= planned;
}
