// Certified farmers markets in San Diego County, from the County's official list
// ("CFM List by Day of the Week", Department of Agriculture, Weights and Measures, Oct 9, 2025).
// Refresh a few times a year: https://www.sandiegocounty.gov/content/dam/sdc/awm/docs/CFM%20List%20by%20Day%20of%20the%20Week%20-%2010-09-2025.pdf
// Left out: markets held every other week (the list doesn't say which weeks).

export const MARKET_LIST_URL =
  "https://www.sandiegocounty.gov/content/dam/sdc/awm/docs/CFM%20List%20by%20Day%20of%20the%20Week%20-%2010-09-2025.pdf";

/** 0 = Sunday … 6 = Saturday. Hours are 24-hour "HH:MM". months = 1–12 when that season applies. */
export interface Market {
  day: number;
  name: string;
  address: string;
  area: string;
  hours: { months: number[]; start: string; end: string }[];
}

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const range = (a: number, b: number) => (a <= b ? ALL.filter((m) => m >= a && m <= b) : ALL.filter((m) => m >= a || m <= b));
const yearRound = (start: string, end: string) => [{ months: ALL, start, end }];

export const MARKETS: Market[] = [
  // Sunday
  { day: 0, name: "Carmel Valley Farmers Market", address: "3710 Del Mar Heights Rd (Torrey Pines High School)", area: "Carmel Valley, San Diego", hours: yearRound("10:00", "14:00") },
  { day: 0, name: "Chula Vista Certified Farmers' Market", address: "300 Park Way, Third Ave to Fourth Ave", area: "Chula Vista", hours: yearRound("10:00", "14:00") },
  { day: 0, name: "Hillcrest Farmers Market", address: "University Ave between Herbert St and Park Blvd", area: "Hillcrest, San Diego", hours: yearRound("09:00", "14:00") },
  { day: 0, name: "La Jolla Farmers Market", address: "7337 Girard Ave", area: "La Jolla, San Diego", hours: yearRound("09:00", "13:00") },
  { day: 0, name: "Leucadia Farmers Market", address: "185 Union St at Vulcan (Paul Ecke Elementary)", area: "Leucadia, Encinitas", hours: yearRound("10:00", "14:00") },
  { day: 0, name: "Rancho Santa Fe Farmers Market", address: "Del Rayo Village Center, 16079 San Dieguito Rd", area: "Rancho Santa Fe", hours: yearRound("09:30", "14:00") },
  { day: 0, name: "Santa Ysabel Farmers Market", address: "21887 Washington St at Hwy 78 and Hwy 79", area: "Santa Ysabel", hours: yearRound("10:00", "18:00") },
  // Monday
  { day: 1, name: "Solana Beach Farmers Market", address: "444 S Cedros Ave", area: "Solana Beach", hours: yearRound("12:00", "16:00") },
  // Tuesday
  { day: 2, name: "Welk Resorts Farmers Market", address: "8860 Lawrence Welk Dr", area: "Escondido", hours: yearRound("15:00", "19:00") },
  { day: 2, name: "Coronado Farmers Market", address: "1201 First St at B Ave", area: "Coronado", hours: yearRound("14:30", "18:00") },
  { day: 2, name: "Escondido Farmers Market", address: "200 E Grand Ave at Juniper", area: "Escondido", hours: [{ months: range(10, 5), start: "14:30", end: "18:00" }, { months: range(6, 9), start: "14:30", end: "19:00" }] },
  { day: 2, name: "Mira Mesa Farmers Market", address: "10510 Reagan Rd at Mira Mesa Blvd", area: "Mira Mesa, San Diego", hours: [{ months: range(2, 10), start: "15:00", end: "19:00" }, { months: range(11, 12), start: "15:00", end: "18:00" }] },
  { day: 2, name: "Otay Ranch Farmers Market", address: "2015 Birch Rd at Eastlake Blvd", area: "Otay Ranch, Chula Vista", hours: yearRound("16:00", "20:00") },
  { day: 2, name: "Pacific Beach Tuesday Farmers Market", address: "4500 Bayard St", area: "Pacific Beach, San Diego", hours: yearRound("14:00", "19:00") },
  // Wednesday
  { day: 3, name: "Carlsbad State Street Farmers Market", address: "2900 State St", area: "Carlsbad Village, Carlsbad", hours: [{ months: range(3, 10), start: "14:30", end: "19:00" }, { months: range(11, 2), start: "14:30", end: "18:00" }] },
  { day: 3, name: "Little Italy Mercato (Wednesday)", address: "501 W Date St", area: "Little Italy, San Diego", hours: yearRound("09:30", "13:30") },
  { day: 3, name: "Ocean Beach Farmers Market", address: "4900 Newport Ave, between Cable and Bacon St", area: "Ocean Beach, San Diego", hours: yearRound("16:00", "20:00") },
  { day: 3, name: "Santee Farmers Market", address: "9600 Carlton Hills Blvd at Mast Blvd", area: "Santee", hours: [{ months: range(11, 2), start: "14:30", end: "18:30" }, { months: range(3, 10), start: "15:00", end: "19:00" }] },
  // Thursday
  { day: 4, name: "Linda Vista Farmers Market", address: "6931 Linda Vista Rd, between Comstock and Ulric St", area: "Linda Vista, San Diego", hours: yearRound("14:00", "19:00") },
  { day: 4, name: "North Park Thursday Market", address: "2900 North Park Way", area: "North Park, San Diego", hours: yearRound("15:00", "19:30") },
  { day: 4, name: "Oceanside Farmers Market", address: "Pier View Way and Coast Hwy", area: "Downtown Oceanside", hours: yearRound("09:00", "13:00") },
  { day: 4, name: "Ramona Grange Growers Exchange", address: "7th St and B St", area: "Ramona", hours: yearRound("16:00", "20:00") },
  { day: 4, name: "Rancho Peñasquitos Farmers Market", address: "10060 Carmel Mountain Rd", area: "Rancho Peñasquitos, San Diego", hours: yearRound("16:00", "19:00") },
  { day: 4, name: "Scripps Ranch Farmers Market", address: "10045 Carroll Canyon Rd", area: "Scripps Ranch, San Diego", hours: yearRound("15:30", "19:30") },
  { day: 4, name: "Ascendkemet Farmers Market (East Village)", address: "639 Kettner Blvd, between Harbor Dr and G St", area: "Downtown San Diego", hours: yearRound("15:00", "19:00") },
  { day: 4, name: "Our Farmer's Market", address: "43rd St and Newton Ave", area: "Southcrest, San Diego", hours: [{ months: range(4, 9), start: "08:00", end: "15:00" }] },
  // Friday
  { day: 5, name: "Ascendkemet Farmers Market (Marina District)", address: "210 W Island Ave, between 1st and Union St", area: "Downtown San Diego", hours: yearRound("13:00", "20:00") },
  { day: 5, name: "Delish National City Farmers Market", address: "Morgan Square, between National City Blvd and Lantana Dr", area: "National City", hours: [{ months: [...range(1, 8), ...range(10, 12)], start: "15:00", end: "19:00" }] },
  { day: 5, name: "Our Farmer's Market", address: "43rd St and Newton Ave", area: "Southcrest, San Diego", hours: [{ months: range(4, 9), start: "08:00", end: "15:00" }] },
  { day: 5, name: "Bernardo Winery Farmers Market", address: "13330 Paseo del Verano Norte", area: "Rancho Bernardo, San Diego", hours: yearRound("09:00", "13:00") },
  { day: 5, name: "Borrego Springs Farmers Market", address: "Palm Canyon Dr and Borrego Springs Rd", area: "Borrego Springs", hours: [{ months: range(11, 4), start: "07:00", end: "12:00" }] },
  { day: 5, name: "La Mesa Village Farmers Market", address: "8300 La Mesa Blvd, between Palm Ave and 4th St", area: "La Mesa Village, La Mesa", hours: [{ months: range(10, 4), start: "15:00", end: "19:00" }, { months: range(5, 9), start: "15:00", end: "19:30" }] },
  { day: 5, name: "Mellano Farm Stand Farmers Market", address: "734 Wilshire Rd", area: "Oceanside", hours: [{ months: range(3, 11), start: "14:00", end: "18:30" }, { months: range(12, 2), start: "14:00", end: "18:00" }] },
  { day: 5, name: "San Marcos Farmers Market", address: "250 N City Dr, between Campus Way and Redel Rd", area: "San Marcos", hours: yearRound("16:00", "20:00") },
  // Saturday
  { day: 6, name: "Ascendkemet Farmers Market (City Heights)", address: "4325 Wightman St", area: "City Heights, San Diego", hours: yearRound("10:00", "14:00") },
  { day: 6, name: "Backroads Farmers Market", address: "14335 Olde Highway 80", area: "El Cajon", hours: yearRound("09:00", "13:00") },
  { day: 6, name: "Our Farmer's Market", address: "43rd St and Newton Ave", area: "Southcrest, San Diego", hours: [{ months: range(4, 9), start: "08:00", end: "15:00" }] },
  { day: 6, name: "Cardiff Farmers Market", address: "3333 Manchester Ave", area: "Cardiff, Encinitas", hours: yearRound("10:00", "14:00") },
  { day: 6, name: "Del Mar Farmers Market", address: "1050 Camino Del Mar (Civic Center)", area: "Del Mar", hours: yearRound("12:00", "16:00") },
  { day: 6, name: "Fallbrook Farmers Market", address: "100 S Main Ave, between Hawthorne and Fig", area: "Fallbrook", hours: yearRound("09:00", "13:00") },
  { day: 6, name: "Little Italy Mercato (Saturday)", address: "501 W Date St", area: "Little Italy, San Diego", hours: yearRound("08:00", "14:00") },
  { day: 6, name: "Mission Valley Farmers Market", address: "7960 Civita Blvd at Russell Park Way", area: "Mission Valley, San Diego", hours: yearRound("09:00", "13:00") },
  { day: 6, name: "Point Loma Farmers Market", address: "Liberty Station, 2750 Dewey Rd", area: "Point Loma, San Diego", hours: yearRound("09:00", "13:00") },
  { day: 6, name: "Poway Farmers Market", address: "14134 Midland Rd at Temple", area: "Poway", hours: yearRound("08:00", "13:00") },
  { day: 6, name: "Santa Ysabel Farmers Market", address: "21887 Washington St at Hwy 78 and Hwy 79", area: "Santa Ysabel", hours: yearRound("10:00", "18:00") },
  { day: 6, name: "Vista Farmers Market", address: "355 S Melrose Dr, south of Hacienda", area: "Vista", hours: yearRound("08:00", "12:00") },
];
