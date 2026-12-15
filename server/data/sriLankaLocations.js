// Official Sri Lanka Administrative Hierarchy (2024 DCS Census — 9 Provinces, 25 Districts, 340 DS Divisions)
// References:
// - Department of Census and Statistics (CPH-2024): 340 Divisional Secretariat Divisions
// - Official District & Divisional Secretariat Gazette Restructuring (Gazette No. 2147/28)

export const SRI_LANKA_PROVINCES = [
  {
    name_en: 'Western Province',
    name_si: 'බස්නාහිර පළාත',
    name_ta: 'மேல் மாகாணம்',
    districts: ['Colombo', 'Gampaha', 'Kalutara'],
  },
  {
    name_en: 'Central Province',
    name_si: 'මධ්‍යම පළාත',
    name_ta: 'மத்திய மாகாணம்',
    districts: ['Kandy', 'Matale', 'Nuwara Eliya'],
  },
  {
    name_en: 'Southern Province',
    name_si: 'දකුණු පළාත',
    name_ta: 'தென் மாகாணம்',
    districts: ['Galle', 'Matara', 'Hambantota'],
  },
  {
    name_en: 'Northern Province',
    name_si: 'උතුරු පළාත',
    name_ta: 'வட மாகாணம்',
    districts: ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya'],
  },
  {
    name_en: 'Eastern Province',
    name_si: 'නැගෙනහිර පළාත',
    name_ta: 'கிழக்கு மாகாணம்',
    districts: ['Batticaloa', 'Ampara', 'Trincomalee'],
  },
  {
    name_en: 'North Western Province',
    name_si: 'වයඹ පළාත',
    name_ta: 'வட மேல் மாகாணம்',
    districts: ['Kurunegala', 'Puttalam'],
  },
  {
    name_en: 'North Central Province',
    name_si: 'උතුරු මැද පළාත',
    name_ta: 'வட மத்திய மாகாணம்',
    districts: ['Anuradhapura', 'Polonnaruwa'],
  },
  {
    name_en: 'Uva Province',
    name_si: 'ඌව පළාත',
    name_ta: 'ஊவா மாகாணம்',
    districts: ['Badulla', 'Monaragala'],
  },
  {
    name_en: 'Sabaragamuwa Province',
    name_si: 'සබරගමුව පළාත',
    name_ta: 'சப்ரகமுவா மாகாணம்',
    districts: ['Ratnapura', 'Kegalle'],
  },
];

export const DISTRICTS_BY_PROVINCE = Object.fromEntries(
  SRI_LANKA_PROVINCES.map((p) => [p.name_en, p.districts])
);

export const PROVINCE_BY_DISTRICT = Object.fromEntries(
  SRI_LANKA_PROVINCES.flatMap((p) => p.districts.map((d) => [d, p.name_en]))
);

export const SRI_LANKA_DISTRICTS = SRI_LANKA_PROVINCES.flatMap((p) => p.districts).sort((a, b) =>
  a.localeCompare(b)
);

// Complete 2024 DCS Census 340 Divisional Secretariat (DS) Divisions across all 25 Districts
export const DIVISIONAL_SECRETARIATS_BY_DISTRICT = {
  // Western Province (40)
  Colombo: [
    'Colombo',
    'Dehiwala',
    'Homagama',
    'Kaduwela',
    'Kesbewa',
    'Kolonnawa',
    'Maharagama',
    'Moratuwa',
    'Padukka',
    'Ratmalana',
    'Seethawaka',
    'Sri Jayawardenepura Kotte',
    'Thimbirigasyaya',
  ],
  Gampaha: [
    'Attanagalla',
    'Biyagama',
    'Divulapitiya',
    'Dompe',
    'Gampaha',
    'Ja-Ela',
    'Katana',
    'Kelaniya',
    'Mahara',
    'Meerigama',
    'Minuwangoda',
    'Negombo',
    'Wattala',
  ],
  Kalutara: [
    'Agalawatta',
    'Bandaragama',
    'Beruwala',
    'Bulathsinhala',
    'Dodangoda',
    'Horana',
    'Ingiriya',
    'Kalutara',
    'Madurawala',
    'Matugama',
    'Millaniya',
    'Palindanuwara',
    'Panadura',
    'Walallawita',
  ],

  // Central Province (41)
  Kandy: [
    'Akurana',
    'Delthota',
    'Doluwa',
    'Ganga Ihala Korale',
    'Gangawata Korale',
    'Harispattuwa',
    'Hatharaliyadda',
    'Kundasale',
    'Medadumbara',
    'Minipe',
    'Panwila',
    'Pasbage Korale',
    'Pathadumbara',
    'Pathahewaheta',
    'Poojapitiya',
    'Thumpane',
    'Udadumbara',
    'Udapalatha',
    'Udunuwara',
    'Yatinuwara',
  ],
  Matale: [
    'Ambanganga Korale',
    'Dambulla',
    'Galewela',
    'Laggala-Pallegama',
    'Matale',
    'Naula',
    'Pallepola',
    'Rattota',
    'Ukuwela',
    'Wilgamuwa',
    'Yatawatta',
  ],
  'Nuwara Eliya': [
    'Ambagamuwa',
    'Hanguranketha',
    'Kotmale East',
    'Kotmale West',
    'Mathurata',
    'Nildandahinna',
    'Norwood',
    'Nuwara Eliya',
    'Thalawakele',
    'Walapane',
  ],

  // Southern Province (50)
  Galle: [
    'Akmeemana',
    'Ambalangoda',
    'Baddegama',
    'Balapitiya',
    'Bentota',
    'Bope-Poddala',
    'Elpitiya',
    'Galle Four Gravets',
    'Gonapinuwala',
    'Habaraduwa',
    'Hikkaduwa',
    'Imaduwa',
    'Karandeniya',
    'Madampagama',
    'Nagoda',
    'Neluwa',
    'Niyagama',
    'Rathgama',
    'Thawalama',
    'Wanduramba',
    'Welivitiya-Divithura',
    'Yakkalamulla',
  ],
  Matara: [
    'Akuressa',
    'Athuraliya',
    'Devinuwara',
    'Dickwella',
    'Hakmana',
    'Kamburupitiya',
    'Kirinda Puhulwella',
    'Kotapola',
    'Malimbada',
    'Matara Four Gravets',
    'Mulatiyana',
    'Pasgoda',
    'Pitabeddara',
    'Thihagoda',
    'Weligama',
    'Welipitiya',
  ],
  Hambantota: [
    'Ambalantota',
    'Angunakolapelessa',
    'Beliatta',
    'Hambantota',
    'Katuwana',
    'Lunugamvehera',
    'Okewela',
    'Sooriyawewa',
    'Tangalle',
    'Tissamaharama',
    'Walasmulla',
    'Weeraketiya',
  ],

  // Northern Province (34)
  Jaffna: [
    'Delft',
    'Island North (Kayts)',
    'Island South (Velanai)',
    'Jaffna',
    'Karainagar',
    'Nallur',
    'Thenmaradchi (Chavakachcheri)',
    'Vadamaradchi East (Maruthankerny)',
    'Vadamaradchi North (Point Pedro)',
    'Vadamaradchi South-West (Karaveddy)',
    'Valikamam East (Kopay)',
    'Valikamam North (Tellippalai)',
    'Valikamam South (Uduvil)',
    'Valikamam South-West (Sandilipay)',
    'Valikamam West (Chankanai)',
  ],
  Kilinochchi: ['Kandavalai', 'Karachchi', 'Pachchilaipalli', 'Poonakary'],
  Mannar: ['Madhu', 'Mannar Town', 'Manthai West', 'Musalai', 'Nanaddan'],
  Mullaitivu: [
    'Manthai East',
    'Maritimepattu',
    'Oddusuddan',
    'Puthukudiyiruppu',
    'Thunukkai',
    'Welioya',
  ],
  Vavuniya: ['Vavuniya', 'Vavuniya North', 'Vavuniya South', 'Vengalacheddikulam'],

  // Eastern Province (45)
  Batticaloa: [
    'Eravur Pattu',
    'Eravur Town',
    'Kattankudy',
    'Koralai Pattu',
    'Koralai Pattu Central',
    'Koralai Pattu North',
    'Koralai Pattu South',
    'Koralai Pattu West',
    'Manmunai North',
    'Manmunai Pattu',
    'Manmunai South & Eruvil Pattu',
    'Manmunai South West',
    'Manmunai West',
    'Porativu Pattu',
  ],
  Ampara: [
    'Addalachchenai',
    'Akkaraipattu',
    'Alayadiwembu',
    'Ampara',
    'Damana',
    'Dehiattakandiya',
    'Irakkamam',
    'Kalmunai Muslim',
    'Kalmunai Tamil',
    'Karaitivu',
    'Lahugala',
    'Mahaoya',
    'Navithanveli',
    'Ninthavur',
    'Padiyathalawa',
    'Pothuvil',
    'Sainthamaruthu',
    'Sammanthurai',
    'Thirukkovil',
    'Uhana',
  ],
  Trincomalee: [
    'Gomarankadawala',
    'Kantalai',
    'Kinniya',
    'Kuchchaveli',
    'Morawewa',
    'Muttur',
    'Padavi Sri Pura',
    'Seruvila',
    'Thambalagamuwa',
    'Trincomalee Town and Gravets',
    'Verugal',
  ],

  // North Western Province (46)
  Kurunegala: [
    'Alawwa',
    'Ambanpola',
    'Bamunakotuwa',
    'Bingiriya',
    'Ehetuwewa',
    'Galgamuwa',
    'Ganewatta',
    'Giribawa',
    'Ibbagamuwa',
    'Kobeigane',
    'Kotawehera',
    'Kuliyapitiya East',
    'Kuliyapitiya West',
    'Kurunegala',
    'Maho',
    'Mallawapitiya',
    'Maspotha',
    'Mawathagama',
    'Narammala',
    'Nikaweratiya',
    'Panduwasnuwara East',
    'Panduwasnuwara West',
    'Pannala',
    'Polgahawela',
    'Polpithigama',
    'Rasnayakapura',
    'Rideegama',
    'Udubaddawa',
    'Wariyapola',
    'Weerambugedara',
  ],
  Puttalam: [
    'Anamaduwa',
    'Arachchikattuwa',
    'Chilaw',
    'Dankotuwa',
    'Kalpitiya',
    'Karuwalagaswewa',
    'Madampe',
    'Mahakumbukkadawala',
    'Mahawewa',
    'Mundalama',
    'Nattandiya',
    'Nawagaththegama',
    'Pallama',
    'Puttalam',
    'Wanathavilluwa',
    'Wennappuwa',
  ],

  // North Central Province (29)
  Anuradhapura: [
    'Galenbindunuwewa',
    'Galnewa',
    'Horowpothana',
    'Ipalogama',
    'Kahatagasdigiliya',
    'Kebithigollewa',
    'Kekirawa',
    'Mahavilachchiya',
    'Medawachchiya',
    'Mihinthale',
    'Nachchadoowa',
    'Nochchiyagama',
    'Nuwaragam Palatha Central',
    'Nuwaragam Palatha East',
    'Padaviya',
    'Palagala',
    'Palugaswewa',
    'Rajanganaya',
    'Rambewa',
    'Thalawa',
    'Thambuttegama',
    'Thirappane',
  ],
  Polonnaruwa: [
    'Dimbulagala',
    'Elahera',
    'Hingurakgoda',
    'Lankapura',
    'Medirigiriya',
    'Thamankaduwa',
    'Welikanda',
  ],

  // Uva Province (26)
  Badulla: [
    'Badulla',
    'Bandarawela',
    'Ella',
    'Haldummulla',
    'Hali-Ela',
    'Haputale',
    'Kandaketiya',
    'Lunugala',
    'Mahiyanganaya',
    'Meegahakivula',
    'Passara',
    'Rideemaliyadda',
    'Soranathota',
    'Uva Paranagama',
    'Welimada',
  ],
  Monaragala: [
    'Badalkumbura',
    'Bibile',
    'Buttala',
    'Kataragama',
    'Madulla',
    'Medagama',
    'Monaragala',
    'Sevanagala',
    'Siyambalanduwa',
    'Thanamalwila',
    'Wellawaya',
  ],

  // Sabaragamuwa Province (29)
  Ratnapura: [
    'Ayagama',
    'Balangoda',
    'Eheliyagoda',
    'Elapatha',
    'Embilipitiya',
    'Godakawela',
    'Imbulpe',
    'Kahawatta',
    'Kalawana',
    'Kalthota',
    'Kiriella',
    'Kolonna',
    'Kuruwita',
    'Nivithigala',
    'Opanayaka',
    'Pelmadulla',
    'Ratnapura',
    'Weligepola',
  ],
  Kegalle: [
    'Aranayaka',
    'Bulathkohupitiya',
    'Dehiovita',
    'Deraniyagala',
    'Galigamuwa',
    'Kegalle',
    'Mawanella',
    'Rambukkana',
    'Ruwanwella',
    'Warakapola',
    'Yatiyanthota',
  ],
};

// Official & historical spelling aliases for matching legacy/existing profile values
// strictly to their canonical 2024 DS Division without altering stored profile rows.
export const DS_ALIAS_TO_CANONICAL = {
  'Colombo::kotte': 'Sri Jayawardenepura Kotte',
  'Colombo::hanwella': 'Seethawaka',
  'Gampaha::mirigama': 'Meerigama',
  'Kandy::kandy four gravets': 'Gangawata Korale',
  'Kandy::gangawata korale & kandy four gravets': 'Gangawata Korale',
  'Kandy::panvila': 'Panwila',
  'Nuwara Eliya::kothmale': 'Kotmale East',
  'Nuwara Eliya::kotmale': 'Kotmale East',
  'Nuwara Eliya::talawakele': 'Thalawakele',
  'Galle::benthota': 'Bentota',
  'Galle::ratgama': 'Rathgama',
  'Galle::weliwitiya-divithura': 'Welivitiya-Divithura',
  'Galle::bope poddala': 'Bope-Poddala',
  'Ampara::dehiaththakandiya': 'Dehiattakandiya',
  'Ampara::eragama': 'Irakkamam',
  'Ampara::samanthurai': 'Sammanthurai',
  'Trincomalee::trincomalee': 'Trincomalee Town and Gravets',
  'Trincomalee::thampalakamam': 'Thambalagamuwa',
  'Kurunegala::mahawa': 'Maho',
  'Kurunegala::katupotha': 'Panduwasnuwara East',
  'Kurunegala::panduwasnuwara': 'Panduwasnuwara West',
  'Kurunegala::ridigama': 'Rideegama',
  'Kurunegala::kotavehera': 'Kotawehera',
  'Puttalam::vanathavillu': 'Wanathavilluwa',
  'Anuradhapura::mihintale': 'Mihinthale',
  'Anuradhapura::nachchaduwa': 'Nachchadoowa',
  'Badulla::uva-paranagama': 'Uva Paranagama',
  'Monaragala::katharagama': 'Kataragama',
  'Monaragala::sewanagala': 'Sevanagala',
  'Monaragala::thanamalvila': 'Thanamalwila',
  'Ratnapura::kuruvita': 'Kuruwita',
  'Ratnapura::kaltota': 'Kalthota',
  'Kegalle::aranayake': 'Aranayaka',
  'Kegalle::dehiowita': 'Dehiovita',
};

export function getProvinceForDistrict(district) {
  if (!district) return '';
  const target = String(district).trim().toLowerCase();
  const match = SRI_LANKA_DISTRICTS.find((d) => d.toLowerCase() === target);
  return match ? PROVINCE_BY_DISTRICT[match] || '' : '';
}

export function getCanonicalDistrict(district) {
  if (!district) return '';
  const target = String(district).trim().toLowerCase();
  return SRI_LANKA_DISTRICTS.find((d) => d.toLowerCase() === target) || '';
}

export function getCanonicalProvince(province) {
  if (!province) return '';
  const target = String(province).trim().toLowerCase();
  const found = SRI_LANKA_PROVINCES.find((p) => p.name_en.toLowerCase() === target);
  return found ? found.name_en : '';
}

export function getDistrictsForProvince(province) {
  const canonical = getCanonicalProvince(province);
  return canonical ? DISTRICTS_BY_PROVINCE[canonical] || [] : [];
}

export function getCanonicalDsDivision(district, dsName) {
  const canonicalDistrict = getCanonicalDistrict(district);
  if (!canonicalDistrict || !dsName) return '';
  const raw = String(dsName).trim().toLowerCase();
  if (!raw) return '';
  const list = DIVISIONAL_SECRETARIATS_BY_DISTRICT[canonicalDistrict] || [];
  const exact = list.find((item) => item.toLowerCase() === raw);
  if (exact) return exact;
  return DS_ALIAS_TO_CANONICAL[`${canonicalDistrict}::${raw}`] || '';
}

export function getMatchingDsValuesForFilter(district, dsName) {
  const canonical = getCanonicalDsDivision(district, dsName);
  if (!canonical) return [];
  const canonicalDistrict = getCanonicalDistrict(district);
  const aliases = Object.entries(DS_ALIAS_TO_CANONICAL)
    .filter(([key, target]) => key.startsWith(`${canonicalDistrict}::`) && target === canonical)
    .map(([key]) => key.split('::')[1]);
  return Array.from(new Set([canonical.toLowerCase(), ...aliases]));
}

export const TOTAL_DS_DIVISIONS_COUNT = Object.values(DIVISIONAL_SECRETARIATS_BY_DISTRICT).reduce(
  (sum, list) => sum + list.length,
  0
);
