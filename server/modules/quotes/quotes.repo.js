const { sqlite } = require('../../db');

class QuotesRepository {
  async getQuoteById(id) {
    const stmt = sqlite.prepare('SELECT * FROM quotes WHERE id = ?');
    return stmt.get(id) || null;
  }

  async listQuotes(filters = {}, limit = 50, offset = 0) {
    let sql = 'SELECT * FROM quotes';
    const params = [];

    if (filters.category) {
      sql += ' WHERE category = ?';
      params.push(filters.category);
    }

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const stmt = sqlite.prepare(sql);
    return stmt.all(...params);
  }

  async markQuoteViewed(userId, quoteId) {
    const viewId = `view_${userId}_${quoteId}_${Date.now()}`;
    const now = Date.now();

    const stmt = sqlite.prepare(`
      INSERT OR IGNORE INTO quote_views (id, user_id, quote_id, viewed_at, liked)
      VALUES (?, ?, ?, ?, 0)
    `);
    
    stmt.run(viewId, userId, quoteId, now);
    return viewId;
  }

  async toggleQuoteLike(userId, quoteId) {
    // First ensure view exists
    await this.markQuoteViewed(userId, quoteId);

    // Get current like status
    const stmtGet = sqlite.prepare('SELECT * FROM quote_views WHERE user_id = ? AND quote_id = ? ORDER BY viewed_at DESC LIMIT 1');
    const currentView = stmtGet.get(userId, quoteId);

    if (!currentView) {
      throw new Error('Quote view not found');
    }

    // Toggle like status
    const newLiked = currentView.liked ? 0 : 1;

    const stmtUpdate = sqlite.prepare('UPDATE quote_views SET liked = ? WHERE id = ?');
    stmtUpdate.run(newLiked, currentView.id);

    return { ...currentView, liked: newLiked };
  }

  async getLikedQuotes(userId, limit = 50) {
    const stmt = sqlite.prepare(`
      SELECT q.*, qv.viewed_at as likedAt
      FROM quote_views qv
      JOIN quotes q ON qv.quote_id = q.id
      WHERE qv.user_id = ? AND qv.liked = 1
      ORDER BY qv.viewed_at DESC
      LIMIT ?
    `);
    
    const rows = stmt.all(userId, limit);
    return rows.map(row => ({
      quote: {
        id: row.id,
        text: row.text,
        author: row.author,
        category: row.category,
        createdAt: row.created_at
      },
      likedAt: row.likedAt
    }));
  }

  async getUserQuoteStats(userId) {
    const stmt = sqlite.prepare(`
      SELECT 
        COUNT(DISTINCT quote_id) as totalViewed,
        COUNT(CASE WHEN liked = 1 THEN 1 END) as totalLiked
      FROM quote_views
      WHERE user_id = ?
    `);
    
    return stmt.get(userId);
  }

  async getUserQuoteViews(userId, limit = 20) {
    const stmt = sqlite.prepare(`
      SELECT qv.*, q.text, q.author, q.category, q.created_at as quote_created_at
      FROM quote_views qv
      JOIN quotes q ON qv.quote_id = q.id
      WHERE qv.user_id = ?
      ORDER BY qv.viewed_at DESC
      LIMIT ?
    `);
    
    const rows = stmt.all(userId, limit);
    return rows.map(row => ({
      view: {
        id: row.id,
        userId: row.user_id,
        quoteId: row.quote_id,
        viewedAt: row.viewed_at,
        liked: row.liked
      },
      quote: {
        id: row.quote_id,
        text: row.text,
        author: row.author,
        category: row.category,
        createdAt: row.quote_created_at
      }
    }));
  }
}

module.exports = new QuotesRepository();
