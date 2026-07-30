/**
 * Auto category detection based on keyword matching against the store name
 * and the full OCR'd receipt text. Keeps a simple, extensible keyword map so
 * new categories/keywords can be added without touching parsing logic.
 */

const CATEGORY_KEYWORDS = {
  Groceries: [
    'grocery', 'groceries', 'supermarket', 'mart', 'sari-sari',
    'sm supermarket', 'puregold', 'robinsons supermarket', 'walmart',
    'kroger', 'landers', 's&r', 'metro market', 'rustan', 'save more',
  ],
  'Restaurant & Dining': [
    'restaurant', 'cafe', 'coffee', 'bistro', 'diner', 'eatery',
    'jollibee', 'mcdonald', 'starbucks', 'kfc', 'burger', 'pizza',
    'grill', 'bar and', 'food court', 'canteen', 'bakery',
  ],
  'Fuel & Transportation': [
    'petron', 'shell', 'caltex', 'gasoline', 'gas station', 'fuel',
    'diesel', 'grab', 'uber', 'taxi', 'toll', 'parking', 'lpg',
  ],
  'Health & Pharmacy': [
    'pharmacy', 'drug', 'mercury drug', 'watsons', 'clinic', 'hospital',
    'medical', 'medicine', 'rose pharmacy', 'southstar',
  ],
  'Retail & Shopping': [
    'department store', 'mall', 'boutique', 'apparel', 'shoes',
    'uniqlo', 'zara', 'h&m', 'electronics', 'appliance', 'bookstore',
    'national book', 'sm store', 'shopwise',
  ],
  Utilities: [
    'electric', 'meralco', 'water district', 'maynilad', 'internet',
    'globe', 'pldt', 'smart telecom', 'converge', 'utility bill',
  ],
  Entertainment: [
    'cinema', 'movie', 'theater', 'theatre', 'ktv', 'karaoke',
    'amusement', 'arcade', 'concert', 'netflix', 'spotify',
  ],
};

function detectCategory(storeName = '', rawText = '') {
  const haystack = `${storeName} ${rawText}`.toLowerCase();

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (haystack.includes(keyword)) {
        return category;
      }
    }
  }
  return 'Others';
}

module.exports = { detectCategory, CATEGORY_KEYWORDS };
