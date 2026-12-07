// Sunrise and sunset times, computed locally (NOAA solar position formulas). No API key needed.
const TZ = "America/Los_Angeles";

export const SAN_DIEGO = { lat: 32.7157, lng: -117.1611 };

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Minutes after UTC midnight of sunrise or sunset on a YYYY-MM-DD date, or null at polar day/night. */
function eventUtcMinutes(date: string, lat: number, lng: number, rising: boolean): number | null {
  const [y, m, d] = date.split("-").map(Number);
  const jd = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5; // Julian day at noon UTC
  const t = (jd - 2451545) / 36525; // Julian centuries since J2000
  const L0 = (280.46646 + t * (36000.76983 + 0.0003032 * t)) % 360;
  const M = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const C = Math.sin(rad(M)) * (1.914602 - t * (0.004817 + 0.000014 * t)) + Math.sin(rad(2 * M)) * (0.019993 - 0.000101 * t) + Math.sin(rad(3 * M)) * 0.000289;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(rad(125.04 - 1934.136 * t));
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(rad(125.04 - 1934.136 * t));
  const decl = deg(Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda))));
  const yv = Math.tan(rad(eps / 2)) ** 2;
  const eqTime = 4 * deg(yv * Math.sin(2 * rad(L0)) - 2 * e * Math.sin(rad(M)) + 4 * e * yv * Math.sin(rad(M)) * Math.cos(2 * rad(L0)) - 0.5 * yv * yv * Math.sin(4 * rad(L0)) - 1.25 * e * e * Math.sin(2 * rad(M)));
  const cosH = Math.cos(rad(90.833)) / (Math.cos(rad(lat)) * Math.cos(rad(decl))) - Math.tan(rad(lat)) * Math.tan(rad(decl));
  if (cosH < -1 || cosH > 1) return null;
  const H = deg(Math.acos(cosH));
  return 720 - 4 * (lng + (rising ? H : -H)) - eqTime;
}

function toLocal(date: string, utcMinutes: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const when = new Date(Date.UTC(y, m - 1, d) + utcMinutes * 60000);
  return new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(when);
}

/** Local sunrise and sunset for a date, as "6:42 AM" / "4:46 PM" in San Diego time. */
export function sunTimes(date: string, lat = SAN_DIEGO.lat, lng = SAN_DIEGO.lng) {
  const up = eventUtcMinutes(date, lat, lng, true);
  const down = eventUtcMinutes(date, lat, lng, false);
  return { date, sunrise: up === null ? null : toLocal(date, up), sunset: down === null ? null : toLocal(date, down) };
}
