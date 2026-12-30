import type photos from './photos.json';

/** Every room and bungalow, from _source/FACTS.md. Names are exact: the enquiry message uses them. */
export interface StayPhoto {
  name: keyof typeof photos;
  alt: string;
  /** Printed under the picture. Say only what is certain about which room it is. */
  caption: string;
  /** CSS object-position */
  at?: string;
}
export interface Stay {
  id: string;
  name: string;
  /** First word or words of the name, for the narrow row of choices on phones */
  short: string;
  guests: number;
  says: string;
  facts: [term: string, value: string][];
  photos: StayPhoto[];
}
export interface Collection {
  id: 'cocoa' | 'coffee';
  title: string;
  lead: string;
  stays: Stay[];
}

// Robusta and Arabica: their listings share photos, so captions name the type of suite, not the suite.
const king: StayPhoto['caption'] = 'A king suite, Heritage Estate Bungalow';

export const cocoa: Collection = {
  id: 'cocoa',
  title: 'Cocoa Collection',
  lead: 'One white bungalow on a wide lawn, taken whole.',
  stays: [
    {
      id: 'planters-bungalow',
      name: 'The Planters Bungalow',
      short: 'The Planters Bungalow',
      guests: 14,
      says: 'Four king suites, the common rooms and a back garden, with nobody else in the house.',
      facts: [
        ['Sleeps', 'Up to 14'],
        ['Beds', 'A king bed and a floor mattress in each suite'],
        ['Bathrooms', 'Four'],
        ['Outside', 'A private back garden'],
      ],
      photos: [
        { name: 'dsc00556', alt: 'King bed with rolled towels, a standing lamp and full-width curtains', caption: 'King suite with the long curtains', at: '50% 60%' },
        { name: 'dsc09965', alt: 'The white bungalow in morning sun, its corner porch opening on to the lawn', caption: 'The corner porch, morning', at: '50% 40%' },
        { name: 'dsc00580', alt: 'King bed in a wide stone-floored room with one corner light', caption: 'King suite with the corner light', at: '50% 68%' },
        { name: 'dsc00610', alt: 'King bed between bedside tables, a wooden wardrobe and a wall mirror', caption: 'King suite with the wall mirror', at: '50% 66%' },
        { name: 'dsc00628', alt: 'King bed under a ceiling crossed with dark beams', caption: 'King suite with the beamed ceiling', at: '50% 62%' },
        { name: 'dsc00592', alt: 'Two rust-red armchairs and a glass-topped table beside long curtains', caption: 'The sitting corner', at: '50% 60%' },
      ],
    },
  ],
};

export const coffee: Collection = {
  id: 'coffee',
  title: 'Coffee Collection',
  lead: 'One tiled bungalow with four suites, each named after a coffee. Take a suite, or take the house.',
  stays: [
    {
      id: 'heritage-estate-bungalow',
      name: 'The Heritage Estate Bungalow',
      short: 'The whole bungalow',
      guests: 14,
      says: 'All four suites and the rooms they share, for one family or one group.',
      facts: [
        ['Sleeps', 'Up to 14'],
        ['Beds', 'Four king, two single, and a floor mattress in each room'],
        ['Bathrooms', 'Four'],
        ['View', 'Mountain and garden'],
        ['Indoors', 'All yours'],
        ['Garden', 'Shared with other guests'],
      ],
      photos: [
        { name: 'dsc00230', alt: 'Two wine-red sofas under a timber ceiling, a hanging lamp, and the bed beyond the arch', caption: 'A sitting room, with the bed through the arch', at: '50% 55%' },
        { name: 'dsc09883', alt: 'The tiled bungalow from the front, its two wings around a stone court', caption: 'The two wings', at: '18% 50%' },
        { name: 'dsc09914', alt: 'Wooden doors and a cane chair on the veranda, seen through leaves', caption: 'A door on the veranda' },
        { name: 'dsc09929', alt: 'The corner of the tiled roof, the lawn and flowering trees beyond', caption: 'The garden side' },
      ],
    },
    {
      id: 'liberica',
      name: 'Liberica Family Suite',
      short: 'Liberica',
      guests: 4,
      says: 'One long room under an arched timber ceiling, with a king bed, a single, and lantern lamps on the wall.',
      facts: [
        ['Sleeps', 'Up to 4'],
        ['Beds', 'One king, one single, one floor mattress'],
        ['Bathroom', 'Private, attached'],
        ['Sitting', 'A two-seat corner in the room'],
        ['View', 'Mountain and garden'],
        ['Shared', 'The bungalow’s common rooms'],
      ],
      photos: [
        { name: 'dsc00218', alt: 'King bed in lamplight with a single bed behind it, under an arched timber ceiling', caption: 'From the sitting corner', at: '50% 70%' },
        { name: 'dsc00222', alt: 'The room from the single bed, looking to the king bed and the curtained window', caption: 'From the single bed', at: '45% 50%' },
      ],
    },
    {
      id: 'excelsa',
      name: 'Excelsa Family Suite',
      short: 'Excelsa',
      guests: 4,
      says: 'One open room with a king bed and a single side by side, and two chairs by the lamp.',
      facts: [
        ['Sleeps', 'Up to 4'],
        ['Beds', 'One king, one single, one floor mattress'],
        ['Bathroom', 'Private, attached'],
        ['Sitting', 'A two-seat corner in the room'],
        ['View', 'Mountain and garden'],
        ['Shared', 'The bungalow’s common rooms'],
      ],
      photos: [
        { name: 'dsc00176', alt: 'King bed and single bed side by side under a timber ceiling', caption: 'Two beds, side by side', at: '50% 70%' },
        { name: 'dsc00170', alt: 'Two wine-red chairs and a lit lamp beside the beds', caption: 'Two chairs by the lamp', at: '30% 50%' },
        { name: 'dsc00204', alt: 'A tripod lamp lit beside a wine-red chair', caption: 'The lamp' },
      ],
    },
    {
      id: 'robusta',
      name: 'Robusta King Suite',
      short: 'Robusta',
      guests: 3,
      says: 'A king bedroom with a sitting room of its own through the arch.',
      facts: [
        ['Sleeps', 'Up to 3'],
        ['Beds', 'One king, one floor mattress'],
        ['Bathroom', 'Private, attached'],
        ['Living room', 'Private, with two sofas'],
        ['View', 'Mountain and garden'],
        ['Shared', 'The bungalow’s other common rooms'],
      ],
      photos: [
        { name: 'dsc00255', alt: 'King bed with a bedside lamp, the entrance room behind', caption: king, at: '50% 70%' },
        { name: 'dsc00233', alt: 'Sitting room with wine-red sofas facing each other and the bed through the arch', caption: king, at: '50% 60%' },
      ],
    },
    {
      id: 'arabica',
      name: 'Arabica King Suite',
      short: 'Arabica',
      guests: 3,
      says: 'Two sofas under a timber ceiling, then the arch, then the bed.',
      facts: [
        ['Sleeps', 'Up to 3'],
        ['Beds', 'One king, one floor mattress'],
        ['Bathroom', 'Private, attached'],
        ['Living room', 'Private, with two sofas'],
        ['View', 'Mountain and garden'],
        ['Shared', 'The bungalow’s other common rooms'],
      ],
      photos: [
        { name: 'dsc00074', alt: 'Sitting room with two wine-red sofas, looking through an arch to the bed', caption: king, at: '50% 60%' },
        { name: 'dsc00127', alt: 'King bed under a timber ceiling, the sitting room beyond the arch', caption: king, at: '50% 70%' },
        { name: 'dsc00126', alt: 'The sitting room and its garden door, from under the arch', caption: king, at: '50% 60%' },
      ],
    },
  ],
};

export const collections = [cocoa, coffee];

export const withEveryStay: string[] = [
  'Breakfast, Kerala dishes and continental',
  'The infinity pool, 7 am to 11 pm, shared by everyone on the estate',
  'Wifi, and a desk to work at',
  'A kettle and an espresso maker',
  'Cotton linen, extra pillows and blankets',
  'Hot water, soap, shampoo and a hairdryer',
  'Housekeeping every day',
  'Badminton, board games, a hammock and a playground',
  'Free parking on the estate',
];

export const goodToKnow: [term: string, value: string][] = [
  ['Arriving', 'From 2 pm to 11 pm. Bring a government photo ID.'],
  ['Leaving', 'By 11 am.'],
  ['Children', 'Welcome at any age. From 11 they count as adults.'],
  ['Lunch and dinner', 'Malabar cooking at our own restaurant, charged separately. Tell us ahead if you can.'],
  ['In the rooms', 'Ceiling fans and hill air. There is no air conditioning and no TV.'],
  ['Quiet hours', '11 pm to 7 am.'],
  ['Smoking', 'Not indoors.'],
  ['Pets', 'No pets, please.'],
];
