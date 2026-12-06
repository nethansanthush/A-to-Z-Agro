import crypto from 'node:crypto';
import { config } from './config.js';
import { queryOne, execute, createNotification } from './db.js';
import { hashPassword, normalizePhone } from './security.js';

export const DEFAULT_CATEGORIES = [
  {
    slug: 'vegetables',
    name_en: 'Vegetables',
    name_si: 'එළවළු',
    name_ta: 'காய்கறிகள்',
    description_en: 'Fresh highland & lowland vegetables directly from Sri Lankan farms.',
    description_si: 'ශ්‍රී ලංකාවේ ගොවිපළවලින් සෘජුවම ලැබෙන නැවුම් උඩරට හා පහතරට එළවළු.',
    description_ta: 'இலங்கைப் பண்ணைகளிலிருந்து நேரடியாகப் பெறப்படும் புதிய காய்கறிகள்.',
    icon: 'carrot',
    sort_order: 1,
  },
  {
    slug: 'fruits',
    name_en: 'Fruits',
    name_si: 'පළතුරු',
    name_ta: 'பழங்கள்',
    description_en: 'Tropical fruits, mangoes, pineapples, papayas, avocados, and berries.',
    description_si: 'නැවුම් නිවර්තන පළතුරු, අඹ, අන්නාසි, පැපොල් සහ අලිගැටපේර.',
    description_ta: 'புதிய வெப்பமண்டல பழங்கள், மாம்பழம், அன்னாசி, பப்பாளி மற்றும் அவகேடோ.',
    icon: 'apple',
    sort_order: 2,
  },
  {
    slug: 'flowers',
    name_en: 'Flowers',
    name_si: 'මල් වර්ග',
    name_ta: 'மலர்கள்',
    description_en: 'Cut flowers, anthuriums, orchids, roses, and floral farm supplies.',
    description_si: 'ඇන්තූරියම්, ඕකිඩ්, රෝස සහ මල් වගා නිෂ්පාදන.',
    description_ta: 'ஆந்தூரியம், ஆர்க்கிட், ரோஜா மற்றும் மலர் வளர்ப்புப் பொருட்கள்.',
    icon: 'flower',
    sort_order: 3,
  },
  {
    slug: 'ornamental-plants',
    name_en: 'Ornamental Plants',
    name_si: 'විසිතුරු පැළ',
    name_ta: 'அலங்காரச் செடிகள்',
    description_en: 'Indoor foliage, bonsai, garden saplings, and landscaping nurseries.',
    description_si: 'ගෘහස්ථ හා උද්‍යාන අලංකරණ පැළ සහ තවාන් නිෂ්පාදන.',
    description_ta: 'உள்ளக மற்றும் தோட்ட அலங்காரச் செடிகள் மற்றும் நாற்றங்கால் பொருட்கள்.',
    icon: 'trees',
    sort_order: 4,
  },
  {
    slug: 'spices',
    name_en: 'Spices',
    name_si: 'කුළුබඩු',
    name_ta: 'மசாலாப் பொருட்கள்',
    description_en: 'Authentic Ceylon cinnamon, black pepper, cardamom, cloves, and nutmeg.',
    description_si: 'පිරිසිදු ලංකා කුරුඳු, ගම්මිරිස්, කරදමුංගු සහ කරාබුනැටි.',
    description_ta: 'தூய இலங்கை இலவங்கப்பட்டை, மிளகு, ஏலக்காய், கிராம்பு மற்றும் ஜாதிக்காய்.',
    icon: 'flame',
    sort_order: 5,
  },
  {
    slug: 'tea',
    name_en: 'Tea',
    name_si: 'තේ',
    name_ta: 'தேயிலை',
    description_en: 'Single-origin Ceylon highland, mid-grown, and artisanal specialty teas.',
    description_si: 'උසස් තත්ත්වයේ ලංකා තේ සහ විශේෂිත තේ නිෂ්පාදන.',
    description_ta: 'உயர் தர இலங்கை தேயிலை மற்றும் சிறப்பு தேயிலை வகைகள்.',
    icon: 'leaf',
    sort_order: 6,
  },
  {
    slug: 'coffee',
    name_en: 'Coffee',
    name_si: 'කෝපි',
    name_ta: 'காபி',
    description_en: 'Shade-grown Sri Lankan Arabica and Robusta estate coffee beans.',
    description_si: 'ශ්‍රී ලංකාවේ වගා කළ උසස් තත්ත්වයේ කෝපි බීජ සහ කුඩු.',
    description_ta: 'இலங்கையில் வளர்க்கப்பட்ட உயர்தர அரபிகா மற்றும் ரோபஸ்டா காபி விதைகள்.',
    icon: 'coffee',
    sort_order: 7,
  },
  {
    slug: 'organic-products',
    name_en: 'Organic Products',
    name_si: 'කාබනික නිෂ්පාදන',
    name_ta: 'இயற்கை / கரிமப் பொருட்கள்',
    description_en: 'Certified organic produce, compost, bio-fertilizers, and heirloom grains.',
    description_si: 'රසායනික ද්‍රව්‍යවලින් තොර කාබනික ආහාර, කොම්පෝස්ට් සහ පාරම්පරික ධාන්‍ය.',
    description_ta: 'ரசாயனமற்ற இயற்கை உணவுகள், மண்புழு உரம் மற்றும் பாரம்பரிய தானியங்கள்.',
    icon: 'sprout',
    sort_order: 8,
  },
  {
    slug: 'agricultural-services',
    name_en: 'Agricultural Services',
    name_si: 'කෘෂිකාර්මික සේවා',
    name_ta: 'வேளாண் சேவைகள்',
    description_en: 'Soil testing, greenhouse engineering, drone spraying, irrigation & machinery.',
    description_si: 'පාංශු පරීක්ෂාව, හරිතාගාර ඉදිකිරීම, ජල සම්පාදන පද්ධති සහ කෘෂි උපදේශන.',
    description_ta: 'மண் பரிசோதனை, பசுமை இல்லம், நீர்ப்பாசன அமைப்பு மற்றும் வேளாண் ஆலோசனை.',
    icon: 'tractor',
    sort_order: 9,
  },
  {
    slug: 'agri-tourism',
    name_en: 'Agri Tourism',
    name_si: 'කෘෂි සංචාරක සේවා',
    name_ta: 'வேளாண் சுற்றுலா',
    description_en: 'Farm stays, educational tours, harvesting experiences, and eco-lodges.',
    description_si: 'ගොවිපළ සංචාර, කෘෂි අධ්‍යාපනික අත්දැකීම් සහ පරිසර හිතකාමී නවාතැන්.',
    description_ta: 'பண்ணைச் சுற்றுலா, வேளாண் கல்வி அனுபவங்கள் மற்றும் இயற்கை தங்குமிடங்கள்.',
    icon: 'mountain',
    sort_order: 10,
  },
  {
    slug: 'other-agriculture-businesses',
    name_en: 'Other Agriculture Businesses',
    name_si: 'වෙනත් කෘෂි ව්‍යාපාර',
    name_ta: 'பிற வேளாண் வணிகங்கள்',
    description_en: 'Seeds, dairy, beekeeping, value-added agro-processing, and export cooperatives.',
    description_si: 'බීජ, මී පැණි, කිරි නිෂ්පාදන, අගය එකතු කළ කෘෂි නිෂ්පාදන සහ සමුපකාර.',
    description_ta: 'விதைகள், தேன், பால் பொருட்கள், மதிப்பு கூட்டப்பட்ட வேளாண் வணிகங்கள்.',
    icon: 'store',
    sort_order: 11,
  },
];

export function seedDatabase() {
  // 1. Ensure Admin User exists (password read strictly from environment configuration)
  const existingAdmin = queryOne(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
  if (!existingAdmin) {
    if (!config.adminInitialPassword) {
      throw new Error(
        'ADMIN_INITIAL_PASSWORD must be configured in environment variables (.env) before initial bootstrap.'
      );
    }
    execute(
      `INSERT INTO users (id, name, email, phone, password_hash, role, is_active, phone_verified)
       VALUES (?, ?, ?, ?, ?, 'admin', 1, 1)`,
      [
        crypto.randomUUID(),
        config.adminName,
        config.adminEmail,
        normalizePhone(config.adminPhone),
        hashPassword(config.adminInitialPassword),
      ]
    );
  }

  // 2. Ensure Categories exist (and backfill Tamil names on existing categories)
  for (const cat of DEFAULT_CATEGORIES) {
    const exists = queryOne(`SELECT id, name_ta FROM categories WHERE slug = ?`, [cat.slug]);
    if (!exists) {
      execute(
        `INSERT INTO categories (id, slug, name_en, name_si, name_ta, description_en, description_si, description_ta, icon, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          crypto.randomUUID(),
          cat.slug,
          cat.name_en,
          cat.name_si,
          cat.name_ta,
          cat.description_en,
          cat.description_si,
          cat.description_ta,
          cat.icon,
          cat.sort_order,
        ]
      );
    } else if (!exists.name_ta) {
      execute(`UPDATE categories SET name_ta = ?, description_ta = ? WHERE id = ?`, [
        cat.name_ta,
        cat.description_ta,
        exists.id,
      ]);
    }
  }

  // 3. Seed realistic Sri Lankan initial profiles only when database has 0 profiles
  const profileCount = queryOne(`SELECT COUNT(*) AS count FROM profiles`)?.count || 0;
  if (profileCount === 0) {

  const sampleProfiles = [
    {
      id: 'prof-uwa-highland',
      profile_type: 'farmer',
      name: 'K. M. Wijeratne Banda',
      business_name: 'Uva Highland Organic Gardens',
      category_slug: 'vegetables',
      is_agri_tourism: 1,
      agri_tourism_services: 'Guided terraced organic farm walk, harvest-your-own salad workshop, highland herbal tea tasting.',
      village: 'Kinigama',
      district: 'Badulla',
      divisional_secretariat: 'Bandarawela',
      phone: '0772345611',
      email: 'wijeratne@uvahighland.lk',
      description:
        'Second-generation highland vegetable grower cultivating chemical-free carrots, leeks, heirloom tomatoes, and strawberries using natural compost and rainwater harvesting in Bandarawela.',
      products: 'Organic Carrots, Leeks, Heirloom Tomatoes, Cabbage, Strawberries',
      services: 'Direct Wholesale Supply, Educational Farm Visits',
      external_link: 'https://wa.me/94772345611',
      external_link_type: 'whatsapp',
      status: 'approved',
      featured: 1,
      phone_verified: 1,
      images: ['/assets/background.jpg', '/assets/samples/highland-vegetables.svg'],
    },
    {
      id: 'prof-matale-spice',
      profile_type: 'entrepreneur',
      name: 'Sanduni Ratnayake',
      business_name: 'Matale Heritage Spice Collective',
      category_slug: 'spices',
      is_agri_tourism: 1,
      agri_tourism_services: 'Spice garden botanical tour, traditional Ceylon cinnamon peeling & spice distillation demonstration.',
      village: 'Ukuwela',
      district: 'Matale',
      divisional_secretariat: 'Ukuwela',
      phone: '0714567890',
      email: 'hello@matalespices.lk',
      description:
        'Connecting 40+ smallholder spice growers in Matale with local hospitality partners and international specialty food buyers. GMP-certified drying and vacuum packaging.',
      products: 'Alba Ceylon Cinnamon, Organic Black Pepper, Green Cardamom, Cloves, Nutmeg',
      services: 'Export Packaging, Spice Farm Tours, Bulk B2B Supply',
      external_link: 'https://www.facebook.com/matalespices',
      external_link_type: 'facebook',
      status: 'approved',
      featured: 1,
      phone_verified: 1,
      images: ['/assets/samples/ceylon-spices.svg'],
    },
    {
      id: 'prof-nuwaraeliya-tea',
      profile_type: 'organization',
      name: 'Rohan Jayawardena',
      business_name: 'Kothmale Green Valley Tea Cooperative',
      category_slug: 'tea',
      is_agri_tourism: 1,
      agri_tourism_services: 'Artisanal hand-rolled tea workshop, misty valley eco-lodge stay, tea plucking heritage experience.',
      village: 'Ramboda',
      district: 'Nuwara Eliya',
      divisional_secretariat: 'Kothmale',
      phone: '0768912345',
      email: 'coop@kothmaletea.lk',
      description:
        'A sustainability-certified cooperative of 65 highland tea smallholders crafting artisanal Orthodox black tea, silver tips, and highland Arabica coffee.',
      products: 'Ceylon Silver Tips, High Grown Pekoe, Artisanal Green Tea, Arabica Coffee Beans',
      services: 'Custom Private Label Tea, Eco-Lodge Farm Stay, Tea Tasting Tours',
      external_link: 'https://www.instagram.com/kothmaletea',
      external_link_type: 'instagram',
      status: 'approved',
      featured: 1,
      phone_verified: 1,
      images: ['/assets/samples/ceylon-tea.svg', '/assets/background.jpg'],
    },
    {
      id: 'prof-kurunegala-nursery',
      profile_type: 'entrepreneur',
      name: 'Chaminda Senanayake',
      business_name: 'Wayamba Tropical Flora & Drip Solutions',
      category_slug: 'agricultural-services',
      is_agri_tourism: 0,
      agri_tourism_services: '',
      village: 'Pannala',
      district: 'Kurunegala',
      divisional_secretariat: 'Pannala',
      phone: '0779087654',
      email: 'info@wayambaagro.lk',
      description:
        'Modern greenhouse engineering, solar-powered drip irrigation installations, and tissue-cultured tropical fruit & ornamental plant nursery serving commercial farms islandwide.',
      products: 'Anthuriums, Grafted Mango Saplings, Orchid Plugs, Drip Irrigation Kits',
      services: 'Polytunnel Construction, Soil Testing, Solar Drip Irrigation Installation',
      external_link: 'https://wayambaagro.lk',
      external_link_type: 'website',
      status: 'approved',
      featured: 1,
      phone_verified: 1,
      images: ['/assets/samples/fruits-flowers.svg'],
    },
    {
      id: 'prof-kandy-coffee',
      profile_type: 'farmer',
      name: 'Nadeesha Herath',
      business_name: 'Hanthana Shade Coffee & Bee Farm',
      category_slug: 'coffee',
      is_agri_tourism: 1,
      agri_tourism_services: 'Roastery tour, forest-garden bee keeping showcase, farm-to-cup tasting sessions.',
      village: 'Hanthana',
      district: 'Kandy',
      divisional_secretariat: 'Kandy Four Gravets',
      phone: '0703344556',
      email: 'nadeesha@hanthanacoffee.lk',
      description:
        'Regenerative agroforestry farm cultivating shade-grown Arabica coffee alongside stingless bee honey and organic pepper vines in the Hanthana mountain range.',
      products: 'Washed Arabica Coffee, Roasted Coffee Beans, Forest Bee Honey, Organic Pepper',
      services: 'Cafe Wholesale Supply, Coffee Tasting & Eco Tours',
      external_link: 'https://wa.me/94703344556',
      external_link_type: 'whatsapp',
      status: 'approved',
      featured: 0,
      phone_verified: 1,
      images: ['/assets/samples/ceylon-tea.svg'],
    },
    {
      id: 'prof-galle-organic',
      profile_type: 'entrepreneur',
      name: 'Dilshan De Silva',
      business_name: 'Southern Bio-Compost & Organic Fruits',
      category_slug: 'organic-products',
      is_agri_tourism: 0,
      agri_tourism_services: '',
      village: 'Elpitiya',
      district: 'Galle',
      divisional_secretariat: 'Elpitiya',
      phone: '0781122334',
      email: 'sales@southernbio.lk',
      description:
        'Producing nutrient-rich vermicompost, organic liquid plant boosters, and fresh tropical fruits including red papaya, king coconut, and pineapple.',
      products: 'Organic Vermicompost, Bio Liquid Fertilizer, Red Papaya, Pineapple, King Coconut',
      services: 'Organic Farm Conversion Consultation, Bulk Compost Delivery',
      external_link: 'https://wa.me/94781122334',
      external_link_type: 'whatsapp',
      status: 'approved',
      featured: 0,
      phone_verified: 1,
      images: ['/assets/samples/fruits-flowers.svg'],
    },
    {
      id: 'prof-pending-sample',
      profile_type: 'farmer',
      name: 'Ruwan Kumara',
      business_name: 'Welimada Fresh Greens',
      category_slug: 'vegetables',
      is_agri_tourism: 0,
      agri_tourism_services: '',
      village: 'Keppetipola',
      district: 'Badulla',
      divisional_secretariat: 'Welimada',
      phone: '0776543210',
      email: 'ruwan@welimadagreens.lk',
      description: 'Fresh highland cabbage, potatoes, and green beans harvested weekly for Colombo & Kandy markets.',
      products: 'Potatoes, Green Beans, Cabbage, Beetroot',
      services: 'Farm Gate Wholesale Pickup',
      external_link: '',
      external_link_type: '',
      status: 'pending',
      featured: 0,
      phone_verified: 1,
      images: ['/assets/samples/highland-vegetables.svg'],
    },
  ];

  for (const p of sampleProfiles) {
    execute(
      `INSERT INTO profiles (
        id, profile_type, name, business_name, category_slug, is_agri_tourism, agri_tourism_services,
        village, district, divisional_secretariat, phone, email, description, products, services,
        external_link, external_link_type, status, featured, phone_verified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.id,
        p.profile_type,
        p.name,
        p.business_name,
        p.category_slug,
        p.is_agri_tourism,
        p.agri_tourism_services,
        p.village,
        p.district,
        p.divisional_secretariat,
        p.phone,
        p.email,
        p.description,
        p.products,
        p.services,
        p.external_link,
        p.external_link_type,
        p.status,
        p.featured,
        p.phone_verified,
      ]
    );

    p.images.forEach((imgUrl, idx) => {
      execute(
        `INSERT INTO profile_images (id, profile_id, image_url, sort_order) VALUES (?, ?, ?, ?)`,
        [crypto.randomUUID(), p.id, imgUrl, idx]
      );
    });
  }

  // Sample comments (1 approved, 1 pending moderation)
  execute(
    `INSERT INTO comments (id, profile_id, visitor_name, visitor_phone, rating, comment, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      'prof-uwa-highland',
      'Amaya Perera',
      '0771239876',
      5,
      'Ordered 40 kg of organic carrots and heirloom tomatoes for our Bandarawela guest house. Super fresh and delivered right on time.',
      'approved',
    ]
  );

  execute(
    `INSERT INTO comments (id, profile_id, visitor_name, visitor_phone, rating, comment, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      'prof-matale-spice',
      'Kasun Fernando',
      '0719876543',
      5,
      'Excellent Ceylon cinnamon aroma! Looking forward to placing a larger export order next month.',
      'pending',
    ]
  );

  // Sample announcements
  execute(
    `INSERT INTO announcements (id, title, category, content, status)
     VALUES (?, ?, ?, ?, 'published')`,
    [
      crypto.randomUUID(),
      'Maha Season Sustainable Cultivation & Direct Buyer Onboarding',
      'seasonal_notice',
      'A to Z Agro is onboarding verified Sri Lankan farmers, spice growers, and agri-tourism hosts for the upcoming harvest cycle. Verified profiles gain direct order requests and buyer inquiry routing across all 25 districts.',
    ]
  );
  execute(
    `INSERT INTO announcements (id, title, category, content, status)
     VALUES (?, ?, ?, ?, 'published')`,
    [
      crypto.randomUUID(),
      'Free Digital Branding Support for Rural Organic Cooperatives',
      'farmer_notice',
      'Agricultural societies and women-led farming collectives in Badulla, Matale, and Nuwara Eliya can now register on A to Z Agro to showcase their products to local hotels and international buyers.',
    ]
  );

  // Sample video advertisements
  execute(
    `INSERT INTO advertisements (id, title, category, video_url, description, status)
     VALUES (?, ?, ?, ?, ?, 'published')`,
    [
      crypto.randomUUID(),
      'Sustainable Highland Farming in Bandarawela — A to Z Agro Showcase',
      'agri_tourism',
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      'Explore terraced organic farms, eco-tourism lodges, and sustainable irrigation initiatives transforming rural Sri Lankan agriculture.',
    ]
  );
  execute(
    `INSERT INTO advertisements (id, title, category, video_url, description, status)
     VALUES (?, ?, ?, ?, ?, 'published')`,
    [
      crypto.randomUUID(),
      'Ceylon Spice Traceability & Farm-to-Market Platform',
      'business_ad',
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
      'Connecting certified spice entrepreneurs in Matale and Kandy directly with hospitality kitchens and global buyers.',
    ]
  );

  // Initial notifications for the seeded pending registration & pending comment
  createNotification({
    recipientRole: 'admin',
    type: 'new_registration',
    title: 'New Registration Pending Review',
    message: 'Welimada Fresh Greens (Ruwan Kumara - Badulla) submitted a farmer registration awaiting approval.',
    relatedType: 'profile',
    relatedId: 'prof-pending-sample',
  });

  createNotification({
    recipientRole: 'admin',
    type: 'new_comment',
    title: 'New Comment Awaiting Moderation',
    message: 'Kasun Fernando posted a comment on Matale Heritage Spice Collective.',
    relatedType: 'profile',
    relatedId: 'prof-matale-spice',
  });
  }

  // 4. Seed initial farmer products only when products table is empty (and linked profiles exist)
  const productCount = queryOne(`SELECT COUNT(*) AS count FROM products`)?.count || 0;
  if (productCount === 0) {
    const sampleProducts = [
      {
        id: 'prod-uwa-carrots',
        profile_id: 'prof-uwa-highland',
        category_slug: 'vegetables',
        name: 'Highland Organic Carrots',
        description: 'Crisp, naturally grown Bandarawela carrots harvested fresh without chemical pesticides.',
        price: 420,
        unit: 'kg',
        available_quantity: '250',
        quantity_unit: 'kg',
        cultivation_type: 'organic',
        contact_order_info: 'Wholesale & retail orders available daily. Morning harvest dispatch.',
        status: 'approved',
        image: '/assets/samples/highland-vegetables.svg',
      },
      {
        id: 'prod-matale-cinnamon',
        profile_id: 'prof-matale-spice',
        category_slug: 'spices',
        name: 'Alba Ceylon Cinnamon Quills',
        description: 'Authentic grade-A Matale Ceylon cinnamon hand-peeled and hygienically packed.',
        price: 4800,
        unit: 'kg',
        available_quantity: '80',
        quantity_unit: 'kg',
        cultivation_type: 'natural',
        contact_order_info: 'Vacuum-sealed 250g, 500g, and 1kg export-grade packs available.',
        status: 'approved',
        image: '/assets/samples/ceylon-spices.svg',
      },
      {
        id: 'prod-kothmale-silvertips',
        profile_id: 'prof-nuwaraeliya-tea',
        category_slug: 'tea',
        name: 'Kothmale Highland Silver Tips Tea',
        description: 'Hand-plucked, sun-dried artisanal Ceylon Silver Tips tea from Kothmale smallholders.',
        price: 3600,
        unit: '250g pack',
        available_quantity: '60',
        quantity_unit: 'packs',
        cultivation_type: 'natural',
        contact_order_info: 'Available for local delivery & specialty tea cafes.',
        status: 'approved',
        image: '/assets/samples/ceylon-tea.svg',
      },
      {
        id: 'prod-hanthana-coffee',
        profile_id: 'prof-kandy-coffee',
        category_slug: 'coffee',
        name: 'Hanthana Shade-Grown Arabica Beans',
        description: 'Medium-roast single-origin Arabica coffee grown under native forest shade in Kandy.',
        price: 2450,
        unit: '500g pack',
        available_quantity: '45',
        quantity_unit: 'packs',
        cultivation_type: 'organic',
        contact_order_info: 'Whole bean or espresso/filter grind on request.',
        status: 'approved',
        image: '/assets/samples/ceylon-tea.svg',
      },
      {
        id: 'prod-galle-vermicompost',
        profile_id: 'prof-galle-organic',
        category_slug: 'organic-products',
        name: 'Pure Bio Vermicompost',
        description: 'Nutrient-dense earthworm compost ideal for organic home gardens and commercial vegetable beds.',
        price: 950,
        unit: '25kg bag',
        available_quantity: '120',
        quantity_unit: 'bags',
        cultivation_type: 'organic',
        contact_order_info: 'Bulk lorry delivery across Southern & Western provinces.',
        status: 'pending',
        image: '/assets/samples/fruits-flowers.svg',
      },
    ];

    for (const pr of sampleProducts) {
      const profExists = queryOne(`SELECT id FROM profiles WHERE id = ?`, [pr.profile_id]);
      if (!profExists) continue;
      execute(
        `INSERT OR IGNORE INTO products (
          id, profile_id, category_slug, name, description, price, currency, unit,
          available_quantity, quantity_unit, cultivation_type, contact_order_info, status
        ) VALUES (?, ?, ?, ?, ?, ?, 'LKR', ?, ?, ?, ?, ?, ?)`,
        [
          pr.id,
          pr.profile_id,
          pr.category_slug,
          pr.name,
          pr.description,
          pr.price,
          pr.unit,
          pr.available_quantity,
          pr.quantity_unit,
          pr.cultivation_type,
          pr.contact_order_info,
          pr.status,
        ]
      );
      execute(
        `INSERT OR IGNORE INTO product_images (id, product_id, image_url, sort_order) VALUES (?, ?, ?, 0)`,
        [`${pr.id}-img-0`, pr.id, pr.image]
      );
    }
  }
}
