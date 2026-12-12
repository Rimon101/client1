import crypto from 'node:crypto';

export const COLOR_OPTIONS = [
  { id: 'White', label: 'White (সাদা)', hex: '#ffffff' },
  { id: 'Navy Blue', label: 'Navy Blue (নেভি ব্লু)', hex: '#1e3a8a' },
  { id: 'Blue', label: 'Blue (নীল)', hex: '#2563eb' },
  { id: 'Black', label: 'Black (কালো)', hex: '#141518' },
  { id: 'Gold', label: 'Gold (সোনালি)', hex: '#d49b1a' },
  { id: 'Red', label: 'Red (লাল)', hex: '#dc2626' },
  { id: 'Pink', label: 'Pink (পিংক)', hex: '#ec4899' },
  { id: 'Green', label: 'Green (সবুজ)', hex: '#16a34a' },
  { id: 'Yellow', label: 'Yellow (হলুদ)', hex: '#eab308' },
  { id: 'Purple', label: 'Purple (পার্পল)', hex: '#7c3aed' },
  {
    id: 'Multicolor',
    label: 'Multicolor (মাল্টিকালার)',
    hex: '#a855f7',
    swatch:
      'conic-gradient(from 90deg, #ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #a855f7, #ec4899, #ef4444)',
  },
  { id: 'Sky Blue', label: 'Sky Blue (আকাশি)', hex: '#0ea5e9' },
];

export const COLOR_IDS = COLOR_OPTIONS.map((c) => c.id);

export const DEFAULT_CATEGORIES = ['লাইটিং', 'গ্যাজেট', 'সিরামিক আইটেম'];

const allColors = [...COLOR_IDS];

export const DEFAULT_PRODUCTS = [
  {
    id: 'galaxy-projector-pro',
    name: 'গ্যালাক্সি প্রজেক্টর প্রো',
    category: 'লাইটিং',
    price: 3600,
    oldPrice: 5600,
    discountLabel: '৩৬% ছাড়',
    isFlashBadge: true,
    freeDelivery: false,
    image: '/assets/products/galaxy-projector.jpg',
    galleryImages: [],
    colors: allColors,
    sold: 14,
    left: 42,
    shortDesc:
      'ঘরের সিলিংয়ে অসাধারণ নক্ষত্র ও গ্যালাক্সির আলো তৈরি করার প্রিমিয়াম প্রজেক্টর, রিমোট ও ১২টি ডিস্ক সহ।',
    specs: [
      '১২টি হাই-ডেফিনিশন গ্যালাক্সি ও নীহারিকা ফিল্ম ডিস্ক',
      '৩৬০-ডিগ্রি সাইলেন্ট রোটেশন ও অটো টাইমার সুবিধা',
      'ওয়ারলেস রিমোট কন্ট্রোল ও ইউএসবি টাইপ-সি ক্যাবল সহ',
    ],
  },
  {
    id: 'sunset-led-lamp',
    name: 'সানসেট প্রজেকশন এলইডি ল্যাম্প',
    category: 'লাইটিং',
    price: 1290,
    oldPrice: 1750,
    discountLabel: '২৬% ছাড়',
    isFlashBadge: true,
    freeDelivery: false,
    image: '/assets/products/sunset-lamp.jpg',
    galleryImages: [],
    colors: allColors,
    sold: 23,
    left: 58,
    shortDesc:
      'ম্যাট ব্ল্যাক ও গোল্ড ফিনিশের আধুনিক সানসেট অ্যাম্বিয়েন্ট টেবিল ল্যাম্প — রুম ডেকোর ও ফটোগ্রাফির জন্য দারুণ।',
    specs: [
      '১৮০-ডিগ্রি অ্যাডজাস্টেবল গোল্ডেন ক্রিস্টাল লেন্স',
      'সফট ওয়ার্ম সানসেট লাইট ও টাচ ডিমার সুইচ',
      'টেকসই অ্যালুমিনিয়াম বডি ও ইউএসবি পাওয়ার সাপ্লাই',
    ],
  },
  {
    id: 'pink-bluetooth-speaker',
    name: 'পিংক ব্লুটুথ স্পিকার',
    category: 'গ্যাজেট',
    price: 999,
    oldPrice: 1350,
    discountLabel: '২৬% ছাড়',
    isFlashBadge: true,
    freeDelivery: false,
    image: '/assets/products/pink-bluetooth-speaker.jpg',
    galleryImages: [],
    colors: allColors,
    sold: 18,
    left: 100,
    shortDesc:
      'স্টাইলিশ মিনি হ্যান্ডব্যাগ ডিজাইনের পোর্টেবল ব্লুটুথ ৫.৩ স্পিকার, গোল্ডেন চেইন স্ট্র্যাপ ও পার্ল চার্ম সহ।',
    specs: [
      'এক চার্জে ১৬ ঘণ্টা পর্যন্ত একটানা মিউজিক প্লেব্যাক',
      'ব্লুটুথ ৫.৩, মেমোরি কার্ড ও হ্যান্ডস-ফ্রি কলিং সুবিধা',
      'দৃষ্টিনন্দন ক্যারি চেইন স্ট্র্যাপ ও পার্ল ডেকোরেশন',
    ],
  },
  {
    id: 'titanium-watch-ultra',
    name: 'টাইটানিয়াম স্মার্ট ওয়াচ',
    category: 'গ্যাজেট',
    price: 2490,
    oldPrice: 3300,
    discountLabel: '২৫% ছাড়',
    isFlashBadge: true,
    freeDelivery: false,
    image: '/assets/products/smartwatch.jpg',
    galleryImages: [],
    colors: allColors,
    sold: 11,
    left: 64,
    shortDesc:
      'অ্যামোলেড অলওয়েজ-অন ডিসপ্লে যুক্ত প্রিমিয়াম ফিটনেস স্মার্টওয়াচ, ব্লুটুথ কলিং ও হেলথ ট্র্যাকিং সহ।',
    specs: [
      '১.৪৩ ইঞ্চি ক্রিস্টাল ক্লিয়ার অ্যামোলেড ডিসপ্লে',
      'ব্লুটুথ কলিং, হার্ট-রেট ও স্লিপ মনিটর সেন্সর',
      'IP68 ওয়াটার-রেজিস্ট্যান্ট ও ৭ দিনের ব্যাটারি ব্যাকআপ',
    ],
  },
  {
    id: 'vitamin-c-serum',
    name: 'ভিটামিন সি ব্রাইটেনিং সিরাম',
    category: 'সিরামিক আইটেম',
    price: 890,
    oldPrice: 1250,
    discountLabel: '২৯% ছাড়',
    isFlashBadge: true,
    freeDelivery: false,
    image: '/assets/products/vitamin-c-serum.jpg',
    galleryImages: [],
    colors: allColors,
    sold: 32,
    left: 48,
    shortDesc:
      'ত্বকের উজ্জ্বলতা বাড়াতে এবং দাগ দূর করতে কার্যকর ভিটামিন সি ও হায়ালুরনিক অ্যাসিড সমৃদ্ধ ৩০ মিলি ফেস সিরাম।',
    specs: [
      'পিওর ভিটামিন সি ও হায়ালুরনিক অ্যাসিড ফর্মুলা (৩০ মিলি)',
      'ডার্ক স্পট কমায় ও ত্বককে প্রাকৃতিকভাবে উজ্জ্বল করে',
      'সব ধরনের ত্বকের জন্য উপযোগী · সরাসরি আমদানিকৃত',
    ],
  },
  {
    id: 'hyaluronic-glow-serum',
    name: 'হায়ালুরনিক অ্যাসিড গ্লো সিরাম',
    category: 'সিরামিক আইটেম',
    price: 950,
    oldPrice: 1300,
    discountLabel: '২৭% ছাড়',
    isFlashBadge: false,
    freeDelivery: false,
    image: '/assets/products/hyaluronic-serum.jpg',
    galleryImages: [],
    colors: allColors,
    sold: 27,
    left: 39,
    shortDesc:
      'ত্বককে গভীর থেকে হাইড্রেট ও নরম রাখতে প্রিমিয়াম হায়ালুরনিক অ্যাসিড হাইড্রেটিং গ্লো ফেস সিরাম।',
    specs: [
      'ডিপ হাইড্রেশন ও ন্যাচারাল গ্লো বুস্টার (৩০ মিলি)',
      'নন-স্টিকি লাইটওয়েট টেক্সচার, দ্রুত শোষিত হয়',
      'ড্রপার বোতল প্যাকেজিং · প্রতিদিন ব্যবহারযোগ্য',
    ],
  },
  {
    id: 'instant-printing-camera',
    name: 'ইনস্ট্যান্ট প্রিন্টিং গ্যাজেট',
    category: 'গ্যাজেট',
    price: 3499,
    oldPrice: 4500,
    discountLabel: '২২% ছাড়',
    isFlashBadge: false,
    freeDelivery: false,
    image: '/assets/products/instant-camera.jpg',
    galleryImages: [],
    colors: allColors,
    sold: 28,
    left: 35,
    shortDesc:
      'কালি ছাড়াই ৩ সেকেন্ডে ছবি প্রিন্ট করার স্মার্ট ইনস্ট্যান্ট প্রিন্টিং ডিজিটাল গ্যাজেট।',
    specs: [
      'ফ্রন্ট ও সেলফি ডুয়াল ১০৮০পি লেন্স ও ফিল্টার',
      '৩টি প্রিন্টিং পেপার রোল ফ্রি · কোনো কালির প্রয়োজন নেই',
      'মাইক্রো এসডি স্লট ও টাইপ-সি ফাস্ট চার্জিং',
    ],
  },
  {
    id: 'digi-cam-digital-camera',
    name: 'ডিজি ক্যাম মিনি গ্যাজেট',
    category: 'গ্যাজেট',
    price: 2850,
    oldPrice: 3500,
    discountLabel: '১৮% ছাড়',
    isFlashBadge: false,
    freeDelivery: false,
    image: '/assets/products/digi-cam.jpg',
    galleryImages: [],
    colors: allColors,
    sold: 19,
    left: 24,
    shortDesc:
      '২৪ মেগাপিক্সেল রেট্রো পকেট গ্যাজেট বিল্ট-ইন ফ্ল্যাশ ও রিস্ট স্ট্র্যাপ সহ ভ্লগিং ও ভ্রমণের জন্য সেরা।',
    specs: [
      '২৪ মেগাপিক্সেল ভিন্টেজ ফটোগ্রাফি ও ১০৮০পি ভিডিও',
      '১৬এক্স ডিজিটাল জুম ও অ্যান্টি-শেক স্ট্যাবিলাইজেশন',
      'রিস্ট স্ট্র্যাপ ও ইউএসবি-সি ডাটা ক্যাবল অন্তর্ভুক্ত',
    ],
  },
];

export const DEFAULT_BANNERS = [
  {
    id: 'banner-1',
    src: '/assets/banners/banner-1.jpg',
    alt: 'আপনজন E-Shop — ইউনিক গ্যাজেট, লাইটিং ও সিরামিক আইটেম ব্যানার ১',
    active: true,
    sort: 1,
  },
  {
    id: 'banner-2',
    src: '/assets/banners/banner-2.jpg',
    alt: 'আপনজন E-Shop — স্মার্ট গ্যাজেট ও প্রিমিয়াম কালেকশন ব্যানার ২',
    active: true,
    sort: 2,
  },
];

export const DEFAULT_COUPONS = [
  {
    id: 'cpn-1',
    code: 'APONJON10',
    discountType: 'percent',
    value: 10,
    minOrder: 1000,
    active: true,
  },
  {
    id: 'cpn-2',
    code: 'WELCOME100',
    discountType: 'flat',
    value: 100,
    minOrder: 1500,
    active: true,
  },
];

export function createDefaultSettings() {
  return {
    brandPrimary: 'আপনজন',
    brandSecondary: 'ই-শপ',
    tagline: 'আপনার বিশ্বাস • আমাদের অঙ্গীকার',
    logoUrl: '/assets/brand/logo.jpg',
    noticeText:
      'আপনার কাঙ্ক্ষিত প্রোডাক্ট খুঁজে না পেলে আমাদের আপনজন ই-শপ ফেসবুক পেজে নক করবেন। ওয়েবসাইটে সব প্রোডাক্ট দেখানো নাও হতে পারে। সেরা দামে পছন্দের পণ্য কিনুন',
    noticeEnabled: true,
    whatsappNumber: '8801619502669',
    whatsappMessage:
      'আসসালামু আলাইকুম আপনজন ই-শপ! আমি একটি প্রোডাক্ট সম্পর্কে জানতে / অর্ডার করতে চাই।',
    facebookUrl:
      'https://www.facebook.com/aponjoneshop?mibextid=wwXIfr&mibextid=wwXIfr',
    dhakaDeliveryFee: 60,
    outsideDeliveryFee: 120,
    flashSaleEnabled: true,
    flashSaleTimerEnabled: true,
    flashSaleEndAt: new Date(Date.now() + 351 * 86400000).toISOString(),
    flashSaleTitle: 'ফ্ল্যাশ সেল',
    flashSaleSubtitle: 'বিশেষ ছাড় — দ্রুত অর্ডার করুন!',
    liveToastEnabled: true,
    liveToastIntervalSec: 5,
    enabledPayments: {
      cod: true,
      bkash: true,
      nagad: true,
      rocket: true,
      card: true,
    },
    merchantWallets: {
      bkash: '01619502669',
      nagad: '01619502669',
      rocket: '01619502669',
    },
    aboutSubTagline: 'Your Trust • Our Promiss',
    aboutBodyOne:
      '🇨🇳 আমরা সরাসরি চীন থেকে বিভিন্ন ধরনের ইউনিক পণ্য, স্মার্ট গ্যাজেট, হোম ডেকোর ও আকর্ষণীয় গিফট আইটেম আমদানি করি। আমাদের লক্ষ্য হলো গ্রাহকদের কাছে প্রিমিয়াম কোয়ালিটির পণ্য সাশ্রয়ী ও যুক্তিসংগত মূল্যে পৌঁছে দেওয়া।',
    aboutBodyTwo:
      'অসংখ্য সন্তুষ্ট কাস্টমারের ভালোবাসা, বিশ্বাস ও ইতিবাচক রিভিউ নিয়ে এগিয়ে চলছে আমাদের পথচলা। প্রতিটি গ্রাহকের সন্তুষ্টি ও আস্থা অর্জন করাই আমাদের প্রধান অঙ্গীকার।',
    aboutHelpline: '01619502669',
    mobileNotifyEnabled: true,
    // A guessable public ntfy topic would expose customer order details, so each
    // fresh installation gets its own random topic unless NTFY_TOPIC is set.
    mobileNotifyTopic:
      process.env.NTFY_TOPIC || `aponjon-eshop-${crypto.randomBytes(4).toString('hex')}`,
    metaPixelId: '',
  };
}

export const PUBLIC_SETTING_KEYS = [
  'brandPrimary',
  'brandSecondary',
  'tagline',
  'logoUrl',
  'noticeText',
  'noticeEnabled',
  'whatsappNumber',
  'whatsappMessage',
  'facebookUrl',
  'dhakaDeliveryFee',
  'outsideDeliveryFee',
  'flashSaleEnabled',
  'flashSaleTimerEnabled',
  'flashSaleEndAt',
  'flashSaleTitle',
  'flashSaleSubtitle',
  'liveToastEnabled',
  'liveToastIntervalSec',
  'enabledPayments',
  'merchantWallets',
  'aboutSubTagline',
  'aboutBodyOne',
  'aboutBodyTwo',
  'aboutHelpline',
  'metaPixelId',
];

export const ORDER_STATUSES = [
  'অর্ডার গ্রহণ',
  'নিশ্চিত হয়েছে',
  'পাঠানো হয়েছে',
  'ডেলিভারি সম্পন্ন',
];

export const PAYMENT_LABELS = {
  cod: 'ক্যাশ অন ডেলিভারি',
  bkash: 'বিকাশ (GoPay)',
  nagad: 'নগদ (GoPay)',
  rocket: 'রকেট',
  card: 'ডেবিট / ক্রেডিট কার্ড',
};
