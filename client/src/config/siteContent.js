export const stats = [
  { value: '10K+', label: 'Happy customers' },
  { value: '100K+', label: 'TB delivered' },
  { value: '7K+', label: 'NAS served' },
  { value: '20K+', label: 'Instagram followers' },
];

export const customers = [];

export const parentCompany = {
  name: 'DigiBuggy',
  legalName: 'DigiBuggy Global Technologies LLP',
  site: 'https://digibuggy.com/',
  gstin: '07AAWFD4871C1Z6',
};

export const quotationSettings = {
  email: 'sales@nastown.com',
  validDays: 7,
  bookingPercent: 10,
  cardChargePercent: 2,
  cancellationDeductionPercent: 50,
  shipping: { min: 3000, max: 5000 },
  bank: {
    payee: 'Digibuggy Global Technologies LLP',
    account: '9949634840',
    accountType: 'Current account',
    ifsc: 'KKBK0000201',
    bank: 'Kotak Mahindra Bank, Nehru Place Branch',
    upi: '0790201A0178379.bqr@kotak',
    qr: '/images/upi-qr.png',
  },
};

export const groupBrands = [
  {
    key: 'digibuggy',
    name: 'DigiBuggy',
    description: 'The parent company: custom PC and storage builders in Nehru Place, New Delhi.',
    url: 'https://digibuggy.com/',
    logo: '/digibuggy-logo.svg',
    logoOnDark: true,
  },
  {
    key: 'dgb',
    name: 'DGB India',
    description: 'Enterprise IT infrastructure.',
    url: 'https://dgbindia.com/',
    logo: '/images/brands/dgb-india-mark.png',
  },
  {
    key: 'avs',
    name: 'AVS',
    description: '',
    url: '',
  },
  {
    key: 'nastown',
    name: 'NASTOWN',
    description: 'NAS storage: choosing, configuring, installing and supporting it.',
    url: '/',
    logo: '/nastown-logo-sm.png',
    current: true,
  },
];

export const experienceZone = {
  name: 'Experience Zone',
  invite: 'See NAS running live. Visit our Experience Zone at Nehru Place.',
  bookVisitText: "Hi NASTOWN, I'd like to book a visit to your Experience Zone at Nehru Place.",
};

export const quoteText = "Hi NASTOWN, I'd like a free quote for a NAS.";
