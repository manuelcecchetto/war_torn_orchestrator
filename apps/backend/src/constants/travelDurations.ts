// Torn travel times with Airstrip (one-way), in minutes.
// Source: https://wiki.torn.com/wiki/Travel (Airstrip column)
export type Minutes = number;

export const travelDurations: Record<string, Minutes> = {
  Mexico: 18,                    // 18 min
  'Cayman Islands': 25,          // 25 min
  Canada: 29,                    // 29 min
  Hawaii: 94,                    // 1h 34m
  'United Kingdom': 111,         // 1h 51m
  Argentina: 117,                // 1h 57m
  Switzerland: 123,              // 2h 03m
  Japan: 158,                    // 2h 38m
  China: 169,                    // 2h 49m
  'United Arab Emirates': 190,   // 3h 10m (Dubai)
  'South Africa': 208            // 3h 28m (Johannesburg)
};

export function getTravelDurationMinutes(destination: string | undefined): Minutes | undefined {
  if (!destination) return undefined;
  if (travelDurations[destination]) {
    return travelDurations[destination];
  }

  // Handle cases like "United Kingdom" where we stored partial keys.
  for (const [key, value] of Object.entries(travelDurations)) {
    if (destination.startsWith(key)) {
      return value;
    }
  }

  return undefined;
}
