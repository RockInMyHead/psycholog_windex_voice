const quotesRepo = require('./quotes.repo');
const { ErrorCodes } = require('../../utils/errors');

class QuotesService {
  constructor() {
    this.repo = quotesRepo;
  }

  async listQuotes(filters = {}, limit = 50, offset = 0) {
    const quotes = await this.repo.listQuotes(filters, limit, offset);
    return quotes.map(quote => this.normalizeQuote(quote));
  }

  async markQuoteViewed(userId, quoteId) {
    // Validate quote exists
    const quote = await this.repo.getQuoteById(quoteId);
    if (!quote) {
      throw ErrorCodes.NOT_FOUND('Цитата');
    }

    await this.repo.markQuoteViewed(userId, quoteId);

    return { viewed: true, quoteId };
  }

  async toggleQuoteLike(userId, quoteId) {
    // Validate quote exists
    const quote = await this.repo.getQuoteById(quoteId);
    if (!quote) {
      throw ErrorCodes.NOT_FOUND('Цитата');
    }

    const view = await this.repo.toggleQuoteLike(userId, quoteId);

    return {
      quoteId,
      liked: view.liked === 1,
      viewedAt: new Date(view.viewedAt)
    };
  }

  async getLikedQuotes(userId, limit = 50) {
    const likedQuotes = await this.repo.getLikedQuotes(userId, limit);

    return likedQuotes.map(item => ({
      ...this.normalizeQuote(item.quote),
      likedAt: new Date(item.likedAt)
    }));
  }

  async getUserLikedQuotes(userId, limit = 50) {
    return this.getLikedQuotes(userId, limit);
  }

  async getUserQuoteStats(userId) {
    const stats = await this.repo.getUserQuoteStats(userId);

    return {
      totalViewed: parseInt(stats.totalViewed) || 0,
      totalLiked: parseInt(stats.totalLiked) || 0
    };
  }

  async getUserQuoteViews(userId, limit = 20) {
    const views = await this.repo.getUserQuoteViews(userId, limit);
    return views.map(row => ({
      view: {
        ...row.view,
        viewedAt: row.view.viewedAt ? new Date(row.view.viewedAt) : null
      },
      quote: this.normalizeQuote(row.quote)
    }));
  }

  // Normalize quote for API response
  normalizeQuote(quote) {
    if (!quote) return null;

    return {
      id: quote.id,
      text: quote.text,
      author: quote.author,
      category: quote.category,
      createdAt: quote.createdAt ? new Date(quote.createdAt) : null
    };
  }
}

module.exports = new QuotesService();
