function normalizeSearchText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function getArticleSearchBlob(article) {
  const parts = [];
  if (article?.excerpt) parts.push(article.excerpt);
  if (article?.summary) parts.push(article.summary);
  if (Array.isArray(article?.sections)) {
    for (const sec of article.sections) {
      if (sec?.heading) parts.push(sec.heading);
      if (Array.isArray(sec?.paragraphs)) parts.push(...sec.paragraphs);
      if (Array.isArray(sec?.bullets)) parts.push(...sec.bullets);
      if (Array.isArray(sec?.steps)) {
        for (const step of sec.steps) {
          if (typeof step === 'string') {
            parts.push(step);
          } else if (step && typeof step === 'object') {
            if (step.title) parts.push(step.title);
            if (step.detail) parts.push(step.detail);
          }
        }
      }
    }
  }
  return normalizeSearchText(parts.join(' '));
}

function scoreArticleMatch(article, query, tokens) {
  const title = normalizeSearchText(article?.title);
  const excerpt = normalizeSearchText(article?.excerpt);
  const summary = normalizeSearchText(article?.summary);
  const keywords = normalizeSearchText((article?.keywords || []).join(' '));
  const fullBlob = getArticleSearchBlob(article);
  const combined = `${title} ${keywords} ${fullBlob}`.trim();

  if (!tokens.every((token) => combined.includes(token))) {
    return -1;
  }

  let score = 0;
  if (title === query) score += 100;
  else if (title.startsWith(query)) score += 70;
  else if (title.includes(query)) score += 50;

  if (keywords.includes(query)) score += 35;
  if (summary.includes(query)) score += 28;
  if (excerpt.includes(query)) score += 25;
  if (fullBlob.includes(query)) score += 15;

  for (const token of tokens) {
    if (title.includes(token)) score += 12;
    if (keywords.includes(token)) score += 8;
    if (summary.includes(token)) score += 6;
    if (excerpt.includes(token)) score += 5;
    if (fullBlob.includes(token)) score += 3;
  }

  return score;
}

/**
 * Full-text search across Help Center articles without category or type dependencies.
 * Matches titles, summaries, excerpts, keywords, section headings, paragraphs, bullets, and steps.
 */
export function searchHelpArticles(articles = [], rawQuery = '') {
  const query = normalizeSearchText(rawQuery);
  if (!query) return [...articles];

  const tokens = query.split(' ').filter(Boolean);
  return articles
    .map((article, index) => ({
      article,
      index,
      score: scoreArticleMatch(article, query, tokens),
    }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    })
    .map((entry) => entry.article);
}
