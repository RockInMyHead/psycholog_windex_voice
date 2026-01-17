/**
 * Retry helper for SQLITE_BUSY errors
 * Provides controlled retry for database operations that may conflict
 */

/**
 * Retries a function call if it fails with SQLITE_BUSY or database is locked errors
 * @param {Function} fn - Async function to retry
 * @param {Object} options - Retry options
 * @param {number} options.retries - Number of retry attempts (default: 3)
 * @param {number} options.delayMs - Base delay between retries in ms (default: 50)
 * @param {number} options.backoffMultiplier - Delay multiplier for each retry (default: 2)
 * @returns {Promise} Result of the function call
 * @throws {Error} Last error if all retries fail
 */
async function retryOnBusy(fn, {
  retries = 3,
  delayMs = 50,
  backoffMultiplier = 2
} = {}) {
  let lastErr;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastErr = error;
      const message = String(error?.message || '');

      // Check if error is SQLITE_BUSY related
      const isBusyError = message.includes('SQLITE_BUSY') ||
                         message.includes('database is locked') ||
                         message.includes('database is temporarily unavailable');

      // If not a busy error, don't retry
      if (!isBusyError) {
        throw error;
      }

      // If this was the last attempt, throw the error
      if (attempt === retries - 1) {
        break;
      }

      // Calculate delay with exponential backoff
      const delay = delayMs * Math.pow(backoffMultiplier, attempt);
      console.warn(`[DB] SQLITE_BUSY detected, retrying in ${delay}ms (attempt ${attempt + 1}/${retries})`);

      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  // All retries failed
  console.error(`[DB] All ${retries} retry attempts failed`);
  throw lastErr;
}

/**
 * Higher-order function that wraps a function with retry logic
 * @param {Function} fn - Function to wrap
 * @param {Object} options - Retry options
 * @returns {Function} Wrapped function
 */
function withRetry(fn, options = {}) {
  return (...args) => retryOnBusy(() => fn(...args), options);
}

module.exports = {
  retryOnBusy,
  withRetry
};
