import { RedstoneRequest, RedstoneResponse } from '@Types';
import { SearchService } from '@Services';
import { SearchType } from '../services/SearchService';

export async function keywordSearch(req: RedstoneRequest, res: RedstoneResponse) {
  const keyword = req.query.keyword as string;
  if (!keyword) {
    return res.status(400).json({
      message: 'Missing parameter: keyword.',
    });
  }

  const searchType = req.query.search_type as SearchType;
  if (searchType !== undefined && !Object.values(SearchType).includes(searchType)) {
    return res.status(500).json({
      message: 'Wrong parameter: search_type is invalid.',
    });
  }

  const { from, size } = req.query;

  const searchResults = await SearchService.keywordQueryUsingElasticsearch(keyword,
    searchType,
    parseInt(from as string || '0'),
    parseInt(size as string || '20'));
  return res.status(200).json({
    results: searchResults,
  });
}

const QUICK_TYPES = ['event', 'tag', 'news'];

// The frontend Http helper percent-encodes query strings twice, so decode
// once more here (same convention as ExtractionController.extract).
const decodeOnce = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch (err) {
    return s;
  }
};

// GET /search/quick?q=...&types=event,tag&limit=5&exclude=1,2
// Postgres-backed search used by the header and newsroom search boxes.
export async function quickSearch(req: RedstoneRequest, res: RedstoneResponse) {
  const q = decodeOnce((req.query.q as string) || '').trim();
  if (!q) {
    return res.status(400).json({ message: 'Missing parameter: q.' });
  }

  const types = decodeOnce((req.query.types as string) || 'event,tag')
    .split(',').map(t => t.trim()).filter(t => QUICK_TYPES.includes(t));
  const limit = parseInt(req.query.limit as string || '20', 10);
  const offset = parseInt(req.query.offset as string || '0', 10);
  const excludeIds = decodeOnce((req.query.exclude as string) || '')
    .split(',').map(id => parseInt(id, 10)).filter(id => !Number.isNaN(id));

  const [events, tags, news] = await Promise.all([
    types.includes('event') ? SearchService.searchEvents(q, { limit, offset }) : undefined,
    types.includes('tag') ? SearchService.searchTags(q, { limit, offset }) : undefined,
    types.includes('news') ? SearchService.searchNews(q, { limit, offset, excludeIds }) : undefined,
  ]);

  return res.status(200).json({ events, tags, news });
}
