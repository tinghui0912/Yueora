/**
 * Help Center taxonomy, content-type metadata, grouped article directory,
 * and multi-field client-side search utilities.
 *
 * Guides first -> FAQ as support -> Troubleshooting for issue resolution.
 */

export const HELP_CONTENT_TYPES = {
  guide: {
    id: 'guide',
    label: 'Guide',
    order: 0,
  },
  faq: {
    id: 'faq',
    label: 'FAQ',
    order: 1,
  },
  troubleshooting: {
    id: 'troubleshooting',
    label: 'Troubleshooting',
    order: 2,
  },
};

export const HELP_TOPIC_DESCRIPTIONS = {
  'Getting Started': 'Add your first score, explore the workflow, and begin practicing.',
  Repertoire: 'Organize folders, favorites, Trash, sharing, and saved scores.',
  'Imports & Recognition': 'Supported formats, import status, review, and note editing.',
  Practice: 'Session setup, Microphone/MIDI readiness, rhythm, and insights.',
  'Preserved Takes': 'Record, preserve, download, comment on, and share takes.',
  'Account & Billing': 'Account email, MFA security, sessions, plans, and receipts.',
  Troubleshooting: 'Diagnose scan failures, file uploads, audio/MIDI, and links.',
};

export function getHelpContentType(article) {
  const candidate = article?.type;
  return HELP_CONTENT_TYPES[candidate] ? candidate : 'guide';
}

export function getHelpContentTypeMeta(typeOrArticle) {
  const key = typeof typeOrArticle === 'string'
    ? (HELP_CONTENT_TYPES[typeOrArticle] ? typeOrArticle : 'guide')
    : getHelpContentType(typeOrArticle);
  return HELP_CONTENT_TYPES[key];
}

export function sortHelpArticlesForBrowsing(articles = []) {
  return [...(articles || [])].sort((a, b) => {
    const orderA = getHelpContentTypeMeta(a).order;
    const orderB = getHelpContentTypeMeta(b).order;
    return orderA - orderB;
  });
}

export function getPopulatedHelpCategories(categories = [], articles = []) {
  const populated = new Set((articles || []).map((a) => a?.category).filter(Boolean));
  return (categories || []).filter((c) => populated.has(c));
}

export function getTopicArticles(articles = [], topic) {
  return sortHelpArticlesForBrowsing(
    (articles || []).filter((a) => a && a.category === topic)
  );
}

export function getHelpArticleGroups(categories = [], articles = []) {
  return getPopulatedHelpCategories(categories, articles).map((category) => ({
    category,
    description: HELP_TOPIC_DESCRIPTIONS[category] || '',
    articles: getTopicArticles(articles, category),
  }));
}

function stepText(item) {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return `${item.title || ''} ${item.detail || ''}`.trim();
}

function buildSearchFields(article) {
  const typeMeta = getHelpContentTypeMeta(article);
  const title = String(article?.title || '').toLowerCase();
  const excerpt = String(article?.excerpt || '').toLowerCase();
  const shortAnswer = String(article?.shortAnswer || '').toLowerCase();
  const category = String(article?.category || '').toLowerCase();
  const keywords = (article?.keywords || []).join(' ').toLowerCase();
  const typeText = `${typeMeta.id} ${typeMeta.label}`.toLowerCase();
  const detailParts = [
    shortAnswer,
    ...(article?.body || []),
    ...(article?.prerequisites || []),
    ...(article?.steps || []).map(stepText),
    ...(article?.notes || []),
    article?.problem || '',
    ...(article?.causes || []),
    ...(article?.fixes || []).map(stepText),
  ];
  const details = detailParts.join(' ').toLowerCase();
  const combined = `${title} ${excerpt} ${keywords} ${category} ${typeText} ${details}`;

  return { title, excerpt, keywords, category, typeText, details, combined };
}

/**
 * Searches all Help articles across every type & category by title, excerpt,
 * keywords, category, content type, body paragraphs, steps, and troubleshooting fields.
 */
export function searchHelpArticles(articles = [], rawQuery = '') {
  const normalized = String(rawQuery || '').trim().toLowerCase();
  if (!normalized) return [];

  const terms = normalized.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const scored = [];
  for (const article of articles || []) {
    if (!article) continue;
    const fields = buildSearchFields(article);
    const allTermsMatch = terms.every((term) => fields.combined.includes(term));
    if (!allTermsMatch) continue;

    let score = 0;
    if (fields.title.includes(normalized)) score += 60;
    if (fields.excerpt.includes(normalized)) score += 20;
    for (const term of terms) {
      if (fields.title.includes(term)) score += 30;
      if (fields.keywords.includes(term)) score += 16;
      if (fields.excerpt.includes(term)) score += 12;
      if (fields.category.includes(term) || fields.typeText.includes(term)) score += 6;
      if (fields.details.includes(term)) score += 4;
    }

    scored.push({
      article,
      score,
      typeOrder: getHelpContentTypeMeta(article).order,
    });
  }

  return scored
    .sort((a, b) => (b.score - a.score) || (a.typeOrder - b.typeOrder))
    .map((entry) => entry.article);
}
