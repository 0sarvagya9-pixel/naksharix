export function coordinateInputNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

export function normalizeBirthCoordinates(latitudeInput: unknown, longitudeInput: unknown) {
  const latitude = coordinateInputNumber(latitudeInput);
  const longitude = coordinateInputNumber(longitudeInput);
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) throw new Error("Latitude must be between -90 and 90.");
  if (!Number.isFinite(longitude) || Math.abs(longitude) > 180) throw new Error("Longitude must be between -180 and 180.");
  return { latitude, longitude };
}
