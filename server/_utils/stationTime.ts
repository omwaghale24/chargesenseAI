// The Indore grid and station booking windows use IST regardless of the server timezone.
export const HOUR_MS = 3600000;
const IST_OFFSET = 330 * 60000;

export function stationHour(time: Date) {
  return new Date(time.getTime() + IST_OFFSET).getUTCHours();
}

export function stationDayStart(time: Date) {
  const shifted = new Date(time.getTime() + IST_OFFSET);
  return new Date(shifted.setUTCHours(0, 0, 0, 0) - IST_OFFSET);
}
