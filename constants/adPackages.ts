export type AdPackage = {
  id: string;
  label: string;
  days: number;
  priceGhs: number;
  badge?: string;
};

export const AD_PACKAGES: AdPackage[] = [
  { id: '1week',   label: '1 Week',   days: 7,   priceGhs: 150 },
  { id: '1month',  label: '1 Month',  days: 30,  priceGhs: 500,  badge: 'Popular' },
  { id: '3months', label: '3 Months', days: 90,  priceGhs: 1200 },
  { id: '6months', label: '6 Months', days: 180, priceGhs: 2000 },
  { id: '1year',   label: '1 Year',   days: 365, priceGhs: 3500, badge: 'Best Value' },
];
