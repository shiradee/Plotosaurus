// Remembers recent dates in this browser so planners can find them without signing in.
export interface DeviceDate { token: string; partnerName: string; savedAt: string }
const KEY = "plotosaurus:dates";

export function deviceDates(): DeviceDate[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((d) => typeof d?.token === "string") : [];
  } catch {
    return [];
  }
}

export function rememberDate(token: string, partnerName: string) {
  try {
    const rest = deviceDates().filter((d) => d.token !== token);
    localStorage.setItem(KEY, JSON.stringify([{ token, partnerName, savedAt: new Date().toISOString() }, ...rest].slice(0, 30)));
  } catch {
    /* storage blocked */
  }
}
