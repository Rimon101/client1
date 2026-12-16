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

export const COLOR_IDS = COLOR_OPTIONS.map((color) => color.id);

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

export const PAYMENT_METHODS = [
  { id: 'cod', label: 'ক্যাশ অন ডেলিভারি' },
  { id: 'bkash', label: 'বিকাশ (GoPay)' },
  { id: 'nagad', label: 'নগদ (GoPay)' },
  { id: 'rocket', label: 'রকেট' },
  { id: 'card', label: 'কার্ড' },
];

export function paymentLabel(id) {
  return Object.prototype.hasOwnProperty.call(PAYMENT_LABELS, id)
    ? PAYMENT_LABELS[id]
    : String(id || '');
}

export const ADMIN_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
  { id: 'products', label: 'প্রোডাক্ট আপলোড', icon: 'CloudUpload' },
  { id: 'orders', label: 'অর্ডার ম্যানেজমেন্ট', icon: 'ShoppingCart' },
  { id: 'categories', label: 'ক্যাটাগরি ম্যানেজ', icon: 'FolderOpen' },
  { id: 'coupons', label: 'কুপন কোড', icon: 'Tag' },
  { id: 'users', label: 'ইউজার ম্যানেজ', icon: 'Users' },
  { id: 'settings', label: 'সাইট সেটিংস', icon: 'Settings' },
  { id: 'banners', label: 'ব্যানার ম্যানেজ', icon: 'Image' },
  { id: 'visitors', label: 'ভিজিটর রিপোর্ট', icon: 'BarChart3' },
  { id: 'security', label: 'নিরাপত্তা সেটিংস', icon: 'Shield' },
];

export const ADMIN_TAB_META = {
  dashboard: {
    title: 'Dashboard',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  products: {
    title: 'প্রোডাক্ট আপলোড',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  orders: {
    title: 'অর্ডার ম্যানেজমেন্ট',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  categories: {
    title: 'ক্যাটাগরি ম্যানেজ',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  coupons: {
    title: 'কুপন কোড',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  users: {
    title: 'ইউজার ম্যানেজ',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  settings: {
    title: 'সাইট সেটিংস',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  banners: {
    title: 'ব্যানার ম্যানেজ',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  visitors: {
    title: 'ভিজিটর রিপোর্ট',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
  security: {
    title: 'নিরাপত্তা সেটিংস',
    description: 'Welcome back, Admin! আপনার স্টোর এখান থেকে A-to-Z কাস্টমাইজ করুন।',
  },
};

export const COMPLAINT_STATUS = {
  new: { label: 'নতুন', tone: 'amber' },
  seen: { label: 'দেখা হয়েছে', tone: 'blue' },
  resolved: { label: 'সমাধান হয়েছে', tone: 'green' },
};
