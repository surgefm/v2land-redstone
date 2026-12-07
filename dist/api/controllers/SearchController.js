"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.quickSearch = exports.keywordSearch = void 0;
const _Services_1 = require("@Services");
const SearchService_1 = require("../services/SearchService");
function keywordSearch(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        const keyword = req.query.keyword;
        if (!keyword) {
            return res.status(400).json({
                message: 'Missing parameter: keyword.',
            });
        }
        const searchType = req.query.search_type;
        if (searchType !== undefined && !Object.values(SearchService_1.SearchType).includes(searchType)) {
            return res.status(500).json({
                message: 'Wrong parameter: search_type is invalid.',
            });
        }
        const { from, size } = req.query;
        const searchResults = yield _Services_1.SearchService.keywordQueryUsingElasticsearch(keyword, searchType, parseInt(from || '0'), parseInt(size || '20'));
        return res.status(200).json({
            results: searchResults,
        });
    });
}
exports.keywordSearch = keywordSearch;
const QUICK_TYPES = ['event', 'tag', 'news'];
// The frontend Http helper percent-encodes query strings twice, so decode
// once more here (same convention as ExtractionController.extract).
const decodeOnce = (s) => {
    try {
        return decodeURIComponent(s);
    }
    catch (err) {
        return s;
    }
};
// GET /search/quick?q=...&types=event,tag&limit=5&exclude=1,2
// Postgres-backed search used by the header and newsroom search boxes.
function quickSearch(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        const q = decodeOnce(req.query.q || '').trim();
        if (!q) {
            return res.status(400).json({ message: 'Missing parameter: q.' });
        }
        const types = decodeOnce(req.query.types || 'event,tag')
            .split(',').map(t => t.trim()).filter(t => QUICK_TYPES.includes(t));
        const limit = parseInt(req.query.limit || '20', 10);
        const offset = parseInt(req.query.offset || '0', 10);
        const excludeIds = decodeOnce(req.query.exclude || '')
            .split(',').map(id => parseInt(id, 10)).filter(id => !Number.isNaN(id));
        const [events, tags, news] = yield Promise.all([
            types.includes('event') ? _Services_1.SearchService.searchEvents(q, { limit, offset }) : undefined,
            types.includes('tag') ? _Services_1.SearchService.searchTags(q, { limit, offset }) : undefined,
            types.includes('news') ? _Services_1.SearchService.searchNews(q, { limit, offset, excludeIds }) : undefined,
        ]);
        return res.status(200).json({ events, tags, news });
    });
}
exports.quickSearch = quickSearch;

//# sourceMappingURL=SearchController.js.map
