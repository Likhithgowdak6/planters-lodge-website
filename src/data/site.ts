import { withBase } from './paths';

export const site = {
  name: 'The Planters Lodge',
  place: 'Wayanad, Kerala',
  phone: '+91 62820 49364',
  tel: '+916282049364',
  wa: '916282049364',
};
export const waLink = (text: string) => `https://wa.me/${site.wa}?text=${encodeURIComponent(text)}`;
/** Link for any "plan your stay" button. With JavaScript it opens the panel; without, it opens WhatsApp. */
export const enquireHref = (stay?: string) =>
  waLink(`Hello Planters Lodge, I would like to ask about a stay${stay ? ` at ${stay}` : ''}.`);
/** Choices in the enquiry panel. */
export const stayChoices: string[] = [
  'The Planters Bungalow',
  'The Heritage Estate Bungalow',
  'Liberica Family Suite',
  'Excelsa Family Suite',
  'Robusta King Suite',
  'Arabica King Suite',
];
export const nav = [
  { href: withBase('/'), label: 'The Lodge' },
  { href: withBase('/stay'), label: 'Stay' },
  { href: withBase('/estate'), label: 'Estate & Table' },
];
