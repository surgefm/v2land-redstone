import { Op, WhereOptions, literal } from 'sequelize';
import { Event, News, Tag, Client, HeaderImage, sequelize } from '@Models';
import { sanitizeClient } from '../ClientService';

// Plain Postgres search used in place of Algolia. Content is mostly Chinese,
// which Postgres full-text search does not tokenize, so we match substrings
// with ILIKE. Every whitespace-separated term must match at least one field.

const MAX_LIMIT = 50;

const escapeLike = (s: string) => s.replace(/[\\%_]/g, c => `\\${c}`);

const toTerms = (query: string) =>
  (query || '').trim().split(/\s+/).filter(Boolean).slice(0, 8);

const clampLimit = (limit: number) => Math.min(Math.max(1, limit || 20), MAX_LIMIT);

function termsWhere(terms: string[], fields: string[]): WhereOptions {
  return {
    [Op.and]: terms.map(term => ({
      [Op.or]: fields.map(field => ({ [field]: { [Op.iLike]: `%${escapeLike(term)}%` } })),
    })),
  };
}

// Rank rows whose primary field contains the whole query first.
// Sequelize aliases the main table by the model name in generated queries.
function primaryFirst(model: { name: string }, field: string, query: string) {
  const quote = (id: string) => `"${id.replace(/"/g, '""')}"`;
  const column = `${quote(model.name)}.${quote(field)}`;
  const pattern = sequelize.escape(`%${escapeLike(query.trim())}%`);
  return literal(`CASE WHEN ${column} ILIKE ${pattern} THEN 0 ELSE 1 END`);
}

export interface SearchOptions {
  limit?: number;
  offset?: number;
}

export async function searchEvents(query: string, { limit = 20, offset = 0 }: SearchOptions = {}) {
  const terms = toTerms(query);
  if (terms.length === 0) return [];

  const events = await Event.findAll({
    where: {
      status: 'admitted',
      ...termsWhere(terms, ['name', 'description', 'pinyin']),
    },
    include: [{
      model: HeaderImage,
      as: 'headerImage',
      required: false,
    }, {
      model: Client,
      as: 'owner',
      required: true,
    }],
    order: [primaryFirst(Event, 'name', query), ['updatedAt', 'DESC']],
    limit: clampLimit(limit),
    offset: Math.max(0, offset || 0),
  });

  return events.map(e => {
    const event = e.get({ plain: true }) as any;
    event.owner = sanitizeClient(event.owner);
    return event;
  });
}

export async function searchTags(query: string, { limit = 20, offset = 0 }: SearchOptions = {}) {
  const terms = toTerms(query);
  if (terms.length === 0) return [];

  const tags = await Tag.findAll({
    where: {
      status: 'visible',
      ...termsWhere(terms, ['name', 'slug', 'description']),
    },
    order: [primaryFirst(Tag, 'name', query), ['updatedAt', 'DESC']],
    limit: clampLimit(limit),
    offset: Math.max(0, offset || 0),
  });

  return tags.map(t => t.get({ plain: true }));
}

export async function searchNews(
  query: string,
  { limit = 20, offset = 0, excludeIds = [] }: SearchOptions & { excludeIds?: number[] } = {},
) {
  const terms = toTerms(query);
  if (terms.length === 0) return [];

  const where: any = {
    status: { [Op.in]: ['admitted', 'pending'] },
    ...termsWhere(terms, ['title', 'abstract', 'source', 'url']),
  };
  const ids = excludeIds.filter(id => Number.isInteger(id));
  if (ids.length > 0) where.id = { [Op.notIn]: ids };

  const news = await News.findAll({
    where,
    order: [primaryFirst(News, 'title', query), ['time', 'DESC']],
    limit: clampLimit(limit),
    offset: Math.max(0, offset || 0),
  });

  return news.map(n => n.get({ plain: true }));
}
