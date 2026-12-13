/** WGS84 precision used by both the compact document and visit identity checks. */
export const compactCoordinate = value => Number.isFinite(value) ? Number(value.toFixed(5)) : NaN;
