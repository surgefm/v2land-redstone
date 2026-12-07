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
exports.searchNews = exports.searchTags = exports.searchEvents = void 0;
const sequelize_1 = require("sequelize");
const _Models_1 = require("@Models");
const ClientService_1 = require("../ClientService");
// Plain Postgres search used in place of Algolia. Content is mostly Chinese,
// which Postgres full-text search does not tokenize, so we match substrings
// with ILIKE. Every whitespace-separated term must match at least one field.
const MAX_LIMIT = 50;
const escapeLike = (s) => s.replace(/[\\%_]/g, c => `\\${c}`);
const toTerms = (query) => (query || '').trim().split(/\s+/).filter(Boolean).slice(0, 8);
const clampLimit = (limit) => Math.min(Math.max(1, limit || 20), MAX_LIMIT);
function termsWhere(terms, fields) {
    return {
        [sequelize_1.Op.and]: terms.map(term => ({
            [sequelize_1.Op.or]: fields.map(field => ({ [field]: { [sequelize_1.Op.iLike]: `%${escapeLike(term)}%` } })),
        })),
    };
}
// Rank rows whose primary field contains the whole query first.
// Sequelize aliases the main table by the model name in generated queries.
function primaryFirst(model, field, query) {
    const quote = (id) => `"${id.replace(/"/g, '""')}"`;
    const column = `${quote(model.name)}.${quote(field)}`;
    const pattern = _Models_1.sequelize.escape(`%${escapeLike(query.trim())}%`);
    return (0, sequelize_1.literal)(`CASE WHEN ${column} ILIKE ${pattern} THEN 0 ELSE 1 END`);
}
function searchEvents(query, { limit = 20, offset = 0 } = {}) {
    return __awaiter(this, void 0, void 0, function* () {
        const terms = toTerms(query);
        if (terms.length === 0)
            return [];
        const events = yield _Models_1.Event.findAll({
            where: Object.assign({ status: 'admitted' }, termsWhere(terms, ['name', 'description', 'pinyin'])),
            include: [{
                    model: _Models_1.HeaderImage,
                    as: 'headerImage',
                    required: false,
                }, {
                    model: _Models_1.Client,
                    as: 'owner',
                    required: true,
                }],
            order: [primaryFirst(_Models_1.Event, 'name', query), ['updatedAt', 'DESC']],
            limit: clampLimit(limit),
            offset: Math.max(0, offset || 0),
        });
        return events.map(e => {
            const event = e.get({ plain: true });
            event.owner = (0, ClientService_1.sanitizeClient)(event.owner);
            return event;
        });
    });
}
exports.searchEvents = searchEvents;
function searchTags(query, { limit = 20, offset = 0 } = {}) {
    return __awaiter(this, void 0, void 0, function* () {
        const terms = toTerms(query);
        if (terms.length === 0)
            return [];
        const tags = yield _Models_1.Tag.findAll({
            where: Object.assign({ status: 'visible' }, termsWhere(terms, ['name', 'slug', 'description'])),
            order: [primaryFirst(_Models_1.Tag, 'name', query), ['updatedAt', 'DESC']],
            limit: clampLimit(limit),
            offset: Math.max(0, offset || 0),
        });
        return tags.map(t => t.get({ plain: true }));
    });
}
exports.searchTags = searchTags;
function searchNews(query, { limit = 20, offset = 0, excludeIds = [] } = {}) {
    return __awaiter(this, void 0, void 0, function* () {
        const terms = toTerms(query);
        if (terms.length === 0)
            return [];
        const where = Object.assign({ status: { [sequelize_1.Op.in]: ['admitted', 'pending'] } }, termsWhere(terms, ['title', 'abstract', 'source', 'url']));
        const ids = excludeIds.filter(id => Number.isInteger(id));
        if (ids.length > 0)
            where.id = { [sequelize_1.Op.notIn]: ids };
        const news = yield _Models_1.News.findAll({
            where,
            order: [primaryFirst(_Models_1.News, 'title', query), ['time', 'DESC']],
            limit: clampLimit(limit),
            offset: Math.max(0, offset || 0),
        });
        return news.map(n => n.get({ plain: true }));
    });
}
exports.searchNews = searchNews;

//# sourceMappingURL=postgresSearch.js.map
