import { Review, ReviewFetchOptions } from '../../types/index.js';
import { logger } from '../../utils/logger.js';
import { piiFilter } from '../../utils/pii-filter.js';
import { dataValidator } from '../../utils/data-validator.js';
import { databaseManager } from '../../utils/database.js';
import { reviewNormalizer } from '../../utils/review-normalizer.js';

export class ReviewFetchService {
  constructor() {
    // Initialize service
  }

  async fetchReviews(options: ReviewFetchOptions): Promise<Review[]> {
    const endTimer = logger.startTimer('fetch_reviews');
    
    try {
      logger.info('Starting review fetch', { options });

      // Fetch from App Store if needed
      const appStoreReviews = options.source === 'app_store' || options.source === 'both'
        ? await this.fetchAppStoreReviews(options)
        : [];

      // Fetch from Play Store if needed
      const playStoreReviews = options.source === 'play_store' || options.source === 'both'
        ? await this.fetchPlayStoreReviews(options)
        : [];

      // Combine and process reviews
      const allReviews = [...appStoreReviews, ...playStoreReviews];
      
      // Apply filters
      const filteredReviews = this.applyFilters(allReviews, options);
      
      // Apply PII filtering
      const piiFilteredReviews = await this.applyPIIFiltering(filteredReviews);
      
      // Apply normalization (6+ words, no emojis, English only)
      const normalizedReviews = await this.applyNormalization(piiFilteredReviews);
      
      // Validate reviews
      const validation = dataValidator.validateReviewsBatch(normalizedReviews);
      
      // Store valid reviews in database
      if (validation.valid.length > 0) {
        await this.storeReviews(validation.valid);
      }

      endTimer();
      
      logger.info('Review fetch completed', {
        totalFetched: allReviews.length,
        afterFilters: filteredReviews.length,
        afterPII: piiFilteredReviews.length,
        afterNormalization: normalizedReviews.length,
        valid: validation.valid.length,
        invalid: validation.invalid.length,
      });

      return validation.valid;
    } catch (error) {
      endTimer();
      logger.error('Review fetch failed', error);
      throw error;
    }
  }

  private async fetchAppStoreReviews(options: ReviewFetchOptions): Promise<Review[]> {
    // Mock implementation - in real scenario, this would use App Store API or scraping
    logger.info('Fetching App Store reviews');
    
    const mockReviews: Review[] = [
      {
        id: `app_store_${Date.now()}_1`,
        rating: 5,
        title: 'Amazing app!',
        text: 'This app has completely changed how I manage my daily tasks. The interface is intuitive and features are exactly what I needed.',
        date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
        source: 'app_store',
        version: '2.1.0',
        device: 'iPhone 14',
        helpfulness: 42,
        processed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: `app_store_${Date.now()}_2`,
        rating: 2,
        title: 'Crashes frequently',
        text: 'The app keeps crashing when I try to open the settings menu. Please fix this issue as it makes the app unusable.',
        date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
        source: 'app_store',
        version: '2.0.9',
        device: 'iPhone 13',
        helpfulness: 15,
        processed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: `app_store_${Date.now()}_3`,
        rating: 4,
        title: 'Great but needs improvement',
        text: 'Overall good app but the sync feature could be better. Sometimes it takes too long to sync data across devices.',
        date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
        source: 'app_store',
        version: '2.1.0',
        device: 'iPad Pro',
        helpfulness: 28,
        processed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    // Apply date filter
    return mockReviews.filter(review => 
      review.date >= options.startDate && review.date <= options.endDate
    );
  }

  private async fetchPlayStoreReviews(options: ReviewFetchOptions): Promise<Review[]> {
    // Mock implementation - in real scenario, this would use Google Play API or scraping
    logger.info('Fetching Play Store reviews');
    
    const mockReviews: Review[] = [
      {
        id: `play_store_${Date.now()}_1`,
        rating: 4,
        title: 'Very useful',
        text: 'This app helps me stay organized. The widget feature is particularly helpful for quick access to important tasks.',
        date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
        source: 'play_store',
        version: '2.1.0',
        device: 'Samsung Galaxy S23',
        helpfulness: 36,
        processed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: `play_store_${Date.now()}_2`,
        rating: 1,
        title: 'Too many ads',
        text: 'The recent update introduced too many advertisements that interrupt the user experience. Considering uninstalling.',
        date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), // 4 days ago
        source: 'play_store',
        version: '2.1.0',
        device: 'Google Pixel 7',
        helpfulness: 8,
        processed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: `play_store_${Date.now()}_3`,
        rating: 5,
        title: 'Perfect for my needs',
        text: 'I have tried many task management apps but this one is the best. Clean interface, reliable sync, and great customer support.',
        date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), // 6 days ago
        source: 'play_store',
        version: '2.0.8',
        device: 'OnePlus 11',
        helpfulness: 51,
        processed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    // Apply date filter
    return mockReviews.filter(review => 
      review.date >= options.startDate && review.date <= options.endDate
    );
  }

  private applyFilters(reviews: Review[], options: ReviewFetchOptions): Review[] {
    return reviews.filter(review => {
      // Rating filter
      if (options.minRating && review.rating < options.minRating) {
        return false;
      }
      if (options.maxRating && review.rating > options.maxRating) {
        return false;
      }

      return true;
    });
  }

  private async applyPIIFiltering(reviews: Review[]): Promise<Review[]> {
    const filteredReviews: Review[] = [];

    for (const review of reviews) {
      try {
        // Filter PII from title
        const titleResult = piiFilter.filterPIIWithContext(review.title, {
          isReview: true,
          source: review.source,
        });

        // Filter PII from text
        const textResult = piiFilter.filterPIIWithContext(review.text, {
          isReview: true,
          source: review.source,
        });

        // Create cleaned review
        const cleanedReview: Review = {
          ...review,
          title: titleResult.cleanedText,
          text: textResult.cleanedText,
        };

        filteredReviews.push(cleanedReview);
      } catch (error) {
        logger.error('PII filtering failed for review', error, { reviewId: review.id });
        // Keep original review if filtering fails
        filteredReviews.push(review);
      }
    }

    return filteredReviews;
  }

  private async applyNormalization(reviews: Review[]): Promise<Review[]> {
    const normalizedReviews: Review[] = [];
    const normalizationResults = reviewNormalizer.normalizeReviewsBatch(reviews);

    logger.info('Review normalization applied', {
      total: normalizationResults.statistics.total,
      accepted: normalizationResults.statistics.accepted,
      rejected: normalizationResults.statistics.rejected,
      acceptanceRate: `${((normalizationResults.statistics.accepted / normalizationResults.statistics.total) * 100).toFixed(1)}%`
    });

    // Log rejection reasons for monitoring
    Object.entries(normalizationResults.statistics.rejectionReasons).forEach(([reason, count]) => {
      logger.debug(`Rejection reason: ${reason}`, { count });
    });

    return normalizationResults.normalized;
  }

  private async storeReviews(reviews: Review[]): Promise<void> {
    const db = databaseManager.getDatabase();
    
    try {
      await databaseManager.executeTransaction(async (db) => {
        for (const review of reviews) {
          await db.run(`
            INSERT OR REPLACE INTO reviews (
              id, rating, title, text, date, source, version, device, 
              helpfulness, processed, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [
            review.id,
            review.rating,
            review.title,
            review.text,
            review.date.toISOString(),
            review.source,
            review.version,
            review.device,
            review.helpfulness,
            review.processed,
            review.createdAt.toISOString(),
            review.updatedAt.toISOString(),
          ]);
        }
      });

      logger.info('Reviews stored successfully', { count: reviews.length });
    } catch (error) {
      logger.error('Failed to store reviews', error);
      throw error;
    }
  }

  filterReviews(reviews: Review[], criteria: any): Review[] {
    return reviews.filter(review => {
      // Source filter
      if (criteria.source && review.source !== criteria.source) {
        return false;
      }

      // Rating filter
      if (criteria.minRating && review.rating < criteria.minRating) {
        return false;
      }
      if (criteria.maxRating && review.rating > criteria.maxRating) {
        return false;
      }

      // Processed filter
      if (criteria.processed !== undefined && review.processed !== criteria.processed) {
        return false;
      }

      // Date range filter
      if (criteria.dateRange) {
        const reviewDate = new Date(review.date);
        if (criteria.dateRange.start && reviewDate < new Date(criteria.dateRange.start)) {
          return false;
        }
        if (criteria.dateRange.end && reviewDate > new Date(criteria.dateRange.end)) {
          return false;
        }
      }

      return true;
    });
  }

  async getAllReviews(): Promise<Review[]> {
    const db = databaseManager.getDatabase();
    
    try {
      const rows = await db.all('SELECT * FROM reviews ORDER BY date DESC');
      
      const reviews: Review[] = rows.map(row => ({
        id: row.id,
        rating: row.rating,
        title: row.title,
        text: row.text,
        date: new Date(row.date),
        source: row.source,
        version: row.version,
        device: row.device,
        helpfulness: row.helpfulness,
        processed: Boolean(row.processed),
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at),
      }));

      logger.info('Retrieved all reviews from database', { count: reviews.length });
      return reviews;
    } catch (error) {
      logger.error('Failed to retrieve reviews from database', error);
      throw error;
    }
  }

  async getReviewsByDateRange(startDate: Date, endDate: Date): Promise<Review[]> {
    const db = databaseManager.getDatabase();
    
    try {
      const rows = await db.all(`
        SELECT * FROM reviews 
        WHERE date >= ? AND date <= ? 
        ORDER BY date DESC
      `, [startDate.toISOString(), endDate.toISOString()]);
      
      const reviews: Review[] = rows.map(row => ({
        id: row.id,
        rating: row.rating,
        title: row.title,
        text: row.text,
        date: new Date(row.date),
        source: row.source,
        version: row.version,
        device: row.device,
        helpfulness: row.helpfulness,
        processed: Boolean(row.processed),
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at),
      }));

      logger.info('Retrieved reviews by date range', { 
        startDate, 
        endDate, 
        count: reviews.length 
      });
      return reviews;
    } catch (error) {
      logger.error('Failed to retrieve reviews by date range', error);
      throw error;
    }
  }

  async markReviewsAsProcessed(reviewIds: string[]): Promise<void> {
    const db = databaseManager.getDatabase();
    
    try {
      await databaseManager.executeTransaction(async (db) => {
        for (const reviewId of reviewIds) {
          await db.run(`
            UPDATE reviews 
            SET processed = TRUE, updated_at = ? 
            WHERE id = ?
          `, [new Date().toISOString(), reviewId]);
        }
      });

      logger.info('Reviews marked as processed', { count: reviewIds.length });
    } catch (error) {
      logger.error('Failed to mark reviews as processed', error);
      throw error;
    }
  }
}
