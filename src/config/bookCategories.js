export const DEFAULT_BOOK_CATEGORIES = [
  'Fiction',
  'Non-Fiction',
  'Literature & Novels',
  'Self-Help & Mindset',
  'Philosophy',
  'History',
  'Science & Technology',
  'Programming & Coding',
  'Business & Finance',
  'Biography & Memoir',
  'Spirituality & Religion',
  'Poetry, Shayari & Gazal',
  'Competitive Exams & Study',
  'Health & Wellness',
  'Art & Design',
  'Comics & Manga',
  'Kids & Stories',
  'Other',
];

export const CUSTOM_CATEGORY_VALUE = '__custom__';

export function normalizeCategoryLabel(rawCategory) {
  const cleaned = String(rawCategory || '').trim();
  if (!cleaned) return 'Other';
  return cleaned;
}

export function isPredefinedCategory(category) {
  if (!category) return true;
  return DEFAULT_BOOK_CATEGORIES.some(
    (item) => item.toLowerCase() === String(category).trim().toLowerCase()
  );
}