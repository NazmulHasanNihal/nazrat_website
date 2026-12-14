import { z } from 'zod';

export type DeliveryZone = 'dhaka_metro' | 'dhaka_sub' | 'outside_dhaka';

export interface BdAreaOption {
  name: string;
  zone: DeliveryZone;
}

export interface BdDistrict {
  name: string;
  areas: BdAreaOption[];
}

export interface BdDivision {
  name: string;
  districts: BdDistrict[];
}

export const BD_DIVISIONS: BdDivision[] = [
  {
    name: 'Dhaka',
    districts: [
      {
        name: 'Dhaka',
        areas: [
          { name: 'Banani', zone: 'dhaka_metro' },
          { name: 'Gulshan 1 & 2', zone: 'dhaka_metro' },
          { name: 'Baridhara', zone: 'dhaka_metro' },
          { name: 'Bashundhara R/A', zone: 'dhaka_metro' },
          { name: 'Dhanmondi', zone: 'dhaka_metro' },
          { name: 'Uttara', zone: 'dhaka_metro' },
          { name: 'Mirpur', zone: 'dhaka_metro' },
          { name: 'Mohammadpur', zone: 'dhaka_metro' },
          { name: 'Motijheel / Paltan', zone: 'dhaka_metro' },
          { name: 'Badda / Rampura', zone: 'dhaka_metro' },
          { name: 'Tejgaon / Farmgate', zone: 'dhaka_metro' },
          { name: 'Wari / Old Dhaka', zone: 'dhaka_metro' },
          { name: 'Savar (Sub-area)', zone: 'dhaka_sub' },
          { name: 'Keraniganj (Sub-area)', zone: 'dhaka_sub' },
          { name: 'Dhamrai (Sub-area)', zone: 'dhaka_sub' },
          { name: 'Dohar / Nawabganj (Sub-area)', zone: 'dhaka_sub' },
        ],
      },
      {
        name: 'Gazipur',
        areas: [
          { name: 'Gazipur Sadar / Tongi', zone: 'dhaka_sub' },
          { name: 'Kaliakair / Sreepur', zone: 'outside_dhaka' },
        ],
      },
      {
        name: 'Narayanganj',
        areas: [
          { name: 'Narayanganj Sadar / Fatullah', zone: 'dhaka_sub' },
          { name: 'Siddhirganj / Rupganj', zone: 'dhaka_sub' },
        ],
      },
      { name: 'Narsingdi', areas: [{ name: 'Narsingdi Sadar', zone: 'outside_dhaka' }] },
      { name: 'Tangail', areas: [{ name: 'Tangail Sadar', zone: 'outside_dhaka' }] },
      { name: 'Faridpur', areas: [{ name: 'Faridpur Sadar', zone: 'outside_dhaka' }] },
      { name: 'Munshiganj', areas: [{ name: 'Munshiganj Sadar', zone: 'outside_dhaka' }] },
      { name: 'Manikganj', areas: [{ name: 'Manikganj Sadar', zone: 'outside_dhaka' }] },
    ],
  },
  {
    name: 'Chattogram',
    districts: [
      { name: 'Chattogram', areas: [{ name: 'Chattogram City (GEC / Nasirabad / Agrabad)', zone: 'outside_dhaka' }, { name: 'Chattogram Outer', zone: 'outside_dhaka' }] },
      { name: "Cox's Bazar", areas: [{ name: "Cox's Bazar Sadar", zone: 'outside_dhaka' }] },
      { name: 'Cumilla', areas: [{ name: 'Cumilla Sadar', zone: 'outside_dhaka' }] },
      { name: 'Feni', areas: [{ name: 'Feni Sadar', zone: 'outside_dhaka' }] },
      { name: 'Noakhali', areas: [{ name: 'Maijdee / Sadar', zone: 'outside_dhaka' }] },
      { name: 'Brahmanbaria', areas: [{ name: 'Brahmanbaria Sadar', zone: 'outside_dhaka' }] },
    ],
  },
  {
    name: 'Sylhet',
    districts: [
      { name: 'Sylhet', areas: [{ name: 'Sylhet City (Zindabazar / Amberkhana)', zone: 'outside_dhaka' }] },
      { name: 'Moulvibazar', areas: [{ name: 'Moulvibazar / Sreemangal', zone: 'outside_dhaka' }] },
      { name: 'Habiganj', areas: [{ name: 'Habiganj Sadar', zone: 'outside_dhaka' }] },
      { name: 'Sunamganj', areas: [{ name: 'Sunamganj Sadar', zone: 'outside_dhaka' }] },
    ],
  },
  {
    name: 'Rajshahi',
    districts: [
      { name: 'Rajshahi', areas: [{ name: 'Rajshahi City', zone: 'outside_dhaka' }] },
      { name: 'Bogura', areas: [{ name: 'Bogura Sadar', zone: 'outside_dhaka' }] },
      { name: 'Pabna', areas: [{ name: 'Pabna Sadar', zone: 'outside_dhaka' }] },
      { name: 'Sirajganj', areas: [{ name: 'Sirajganj Sadar', zone: 'outside_dhaka' }] },
    ],
  },
  {
    name: 'Khulna',
    districts: [
      { name: 'Khulna', areas: [{ name: 'Khulna City', zone: 'outside_dhaka' }] },
      { name: 'Jashore', areas: [{ name: 'Jashore Sadar', zone: 'outside_dhaka' }] },
      { name: 'Kushtia', areas: [{ name: 'Kushtia Sadar', zone: 'outside_dhaka' }] },
      { name: 'Satkhira', areas: [{ name: 'Satkhira Sadar', zone: 'outside_dhaka' }] },
    ],
  },
  {
    name: 'Barishal',
    districts: [
      { name: 'Barishal', areas: [{ name: 'Barishal City', zone: 'outside_dhaka' }] },
      { name: 'Patuakhali', areas: [{ name: 'Patuakhali Sadar', zone: 'outside_dhaka' }] },
      { name: 'Bhola', areas: [{ name: 'Bhola Sadar', zone: 'outside_dhaka' }] },
    ],
  },
  {
    name: 'Rangpur',
    districts: [
      { name: 'Rangpur', areas: [{ name: 'Rangpur City', zone: 'outside_dhaka' }] },
      { name: 'Dinajpur', areas: [{ name: 'Dinajpur Sadar', zone: 'outside_dhaka' }] },
      { name: 'Saidpur / Nilphamari', areas: [{ name: 'Saidpur', zone: 'outside_dhaka' }] },
    ],
  },
  {
    name: 'Mymensingh',
    districts: [
      { name: 'Mymensingh', areas: [{ name: 'Mymensingh City', zone: 'outside_dhaka' }] },
      { name: 'Jamalpur', areas: [{ name: 'Jamalpur Sadar', zone: 'outside_dhaka' }] },
      { name: 'Netrokona', areas: [{ name: 'Netrokona Sadar', zone: 'outside_dhaka' }] },
    ],
  },
];

/**
 * Normalize Bangladeshi mobile numbers into 01XXXXXXXXX format.
 * Accepts +8801..., 8801..., 01..., with spaces or hyphens.
 */
export function normalizeBdPhone(raw: string): string {
  const cleaned = (raw || '').replace(/[\s\-()]/g, '');
  if (/^\+?8801[3-9]\d{8}$/.test(cleaned)) {
    return cleaned.replace(/^\+?88/, '');
  }
  return cleaned;
}

export function isValidBdPhone(raw: string): boolean {
  const normalized = normalizeBdPhone(raw);
  return /^01[3-9]\d{8}$/.test(normalized);
}

export function resolveDeliveryZone(division: string, district: string, area: string): DeliveryZone {
  const divObj = BD_DIVISIONS.find((d) => d.name === division);
  const distObj = divObj?.districts.find((d) => d.name === district);
  const areaObj = distObj?.areas.find((a) => a.name === area);
  if (areaObj) return areaObj.zone;
  if (district === 'Dhaka') return 'dhaka_metro';
  return 'outside_dhaka';
}

export function calculateBdShippingFee(input: { division: string; district: string; area: string }): {
  fee: number;
  zone: DeliveryZone;
  label: string;
} {
  const zone = resolveDeliveryZone(input.division, input.district, input.area);
  if (zone === 'dhaka_metro') {
    return { fee: 80, zone, label: 'Dhaka Metro' };
  }
  if (zone === 'dhaka_sub') {
    return { fee: 120, zone, label: 'Dhaka Sub-area' };
  }
  return { fee: 150, zone, label: 'Outside Dhaka' };
}

export const bdCheckoutSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name'),
  phone: z
    .string()
    .transform((v) => normalizeBdPhone(v))
    .refine((v) => /^01[3-9]\d{8}$/.test(v), {
      message: 'Enter a valid Bangladesh mobile number (01XXXXXXXXX)',
    }),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .or(z.literal(''))
    .optional(),
  division: z.string().min(1, 'Select a division'),
  district: z.string().min(1, 'Select a district'),
  area: z.string().min(1, 'Select an area'),
  address: z.string().trim().min(5, 'Please enter your full street/house address'),
});
