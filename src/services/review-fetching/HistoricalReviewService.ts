import { ReviewFetchService } from './ReviewFetchService.js';
import { ReviewFetchOptions, Review } from '../../types/index.js';
import { logger } from '../../utils/logger.js';
import { databaseManager } from '../../utils/database.js';

export interface HistoricalReviewOptions extends ReviewFetchOptions {
  weeksToFetch: number; // 8-10 weeks
  batchSize?: number; // Process in batches to avoid memory issues
  skipExisting?: boolean; // Skip reviews that already exist in database
}

export interface HistoricalReviewResult {
  totalFetched: number;
  totalStored: number;
  totalSkipped: number;
  weeksProcessed: number;
  errors: string[];
  processingTime: number;
  weeklyBreakdown: {
    week: string;
    fetched: number;
    stored: number;
    skipped: number;
  }[];
}

export class HistoricalReviewService {
  private reviewFetchService: ReviewFetchService;

  constructor() {
    this.reviewFetchService = new ReviewFetchService();
  }

  async fetchHistoricalReviews(options: HistoricalReviewOptions): Promise<HistoricalReviewResult> {
    const startTime = Date.now();
    const endTimer = logger.startTimer('fetch_historical_reviews');

    logger.info('Starting historical review fetch', {
      weeksToFetch: options.weeksToFetch,
      source: options.source,
      batchSize: options.batchSize || 100
    });

    const result: HistoricalReviewResult = {
      totalFetched: 0,
      totalStored: 0,
      totalSkipped: 0,
      weeksProcessed: 0,
      errors: [],
      processingTime: 0,
      weeklyBreakdown: []
    };

    try {
      // Calculate date ranges for each week
      const weeklyRanges = this.calculateWeeklyRanges(options.weeksToFetch);
      
      for (let i = 0; i < weeklyRanges.length; i++) {
        const weekRange = weeklyRanges[i];
        const weekNumber = i + 1;
        
        logger.info(`Processing week ${weekNumber}/${options.weeksToFetch}`, {
          startDate: weekRange.startDate.toISOString(),
          endDate: weekRange.endDate.toISOString()
        });

        try {
          const weekResult = await this.processWeek({
            ...options,
            startDate: weekRange.startDate,
            endDate: weekRange.endDate
          });

          result.totalFetched += weekResult.fetched;
          result.totalStored += weekResult.stored;
          result.totalSkipped += weekResult.skipped;
          result.weeksProcessed++;

          result.weeklyBreakdown.push({
            week: `Week ${weekNumber}`,
            fetched: weekResult.fetched,
            stored: weekResult.stored,
            skipped: weekResult.skipped
          });

          logger.info(`Week ${weekNumber} completed`, weekResult);

        } catch (error) {
          const errorMsg = `Week ${weekNumber} failed: ${error.message}`;
          result.errors.push(errorMsg);
          logger.error('Weekly processing failed', error, { weekNumber });
        }
      }

      result.processingTime = Date.now() - startTime;
      
      endTimer();
      
      logger.info('Historical review fetch completed', {
        totalFetched: result.totalFetched,
        totalStored: result.totalStored,
        totalSkipped: result.totalSkipped,
        weeksProcessed: result.weeksProcessed,
        processingTime: `${result.processingTime}ms`,
        errors: result.errors.length
      });

      return result;

    } catch (error) {
      endTimer();
      logger.error('Historical review fetch failed', error);
      throw error;
    }
  }

  private calculateWeeklyRanges(weeks: number): { startDate: Date; endDate: Date }[] {
    const ranges: { startDate: Date; endDate: Date }[] = [];
    const now = new Date();

    for (let i = 0; i < weeks; i++) {
      const endDate = new Date(now);
      endDate.setDate(now.getDate() - (i * 7));
      
      const startDate = new Date(endDate);
      startDate.setDate(endDate.getDate() - 7);

      ranges.push({
        startDate: this.startOfWeek(startDate),
        endDate: this.endOfWeek(endDate)
      });
    }

    return ranges.reverse(); // Process oldest to newest
  }

  private startOfWeek(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff));
  }

  private endOfWeek(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() + (day === 0 ? 0 : 7 - day);
    return new Date(d.setDate(diff));
  }

  private async processWeek(options: ReviewFetchOptions): Promise<{
    fetched: number;
    stored: number;
    skipped: number;
  }> {
    // Fetch reviews for the week
    const reviews = await this.reviewFetchService.fetchReviews(options);
    
    let stored = 0;
    let skipped = 0;

    if (options.skipExisting) {
      // Check which reviews already exist
      const existingIds = await this.getExistingReviewIds(reviews.map(r => r.id));
      
      for (const review of reviews) {
        if (existingIds.includes(review.id)) {
          skipped++;
        } else {
          await this.storeReview(review);
          stored++;
        }
      }
    } else {
      // Store all reviews
      for (const review of reviews) {
        await this.storeReview(review);
        stored++;
      }
    }

    return {
      fetched: reviews.length,
      stored,
      skipped
    };
  }

  private async getExistingReviewIds(reviewIds: string[]): Promise<string[]> {
    const db = databaseManager.getDatabase();
    
    try {
      const placeholders = reviewIds.map(() => '?').join(',');
      const rows = await db.all(
        `SELECT id FROM reviews WHERE id IN (${placeholders})`,
        reviewIds
      );
      
      return rows.map(row => row.id);
    } catch (error) {
      logger.error('Failed to check existing review IDs', error);
      return [];
    }
  }

  private async storeReview(review: Review): Promise<void> {
    const db = databaseManager.getDatabase();
    
    try {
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
    } catch (error) {
      logger.error('Failed to store review', error, { reviewId: review.id });
      throw error;
    }
  }

  async getHistoricalReviewStats(): Promise<{
    totalReviews: number;
    dateRange: { earliest: string; latest: string };
    sourceDistribution: Record<string, number>;
    weeklyAverages: { week: string; count: number; avgRating: number }[];
  }> {
    const db = databaseManager.getDatabase();
    
    try {
      // Get overall stats
      const totalResult = await db.get('SELECT COUNT(*) as count FROM reviews');
      const dateRangeResult = await db.get(`
        SELECT 
          MIN(date) as earliest,
          MAX(date) as latest 
        FROM reviews
      `);
      
      // Get source distribution
      const sourceRows = await db.all(`
        SELECT source, COUNT(*) as count 
        FROM reviews 
        GROUP BY source
      `);
      const sourceDistribution = sourceRows.reduce((acc, row) => {
        acc[row.source] = row.count;
        return acc;
      }, {});

      // Get weekly averages
      const weeklyRows = await db.all(`
        SELECT 
          strftime('%Y-W%W', date) as week,
          COUNT(*) as count,
          AVG(rating) as avgRating
        FROM reviews 
        GROUP BY strftime('%Y-W%W', date)
        ORDER BY week DESC
        LIMIT 12
      `);

      return {
        totalReviews: totalResult.count,
        dateRange: {
          earliest: dateRangeResult.earliest,
          latest: dateRangeResult.latest
        },
        sourceDistribution,
        weeklyAverages: weeklyRows.map(row => ({
          week: row.week,
          count: row.count,
          avgRating: Math.round(row.avgRating * 100) / 100
        }))
      };

    } catch (error) {
      logger.error('Failed to get historical review stats', error);
      throw error;
    }
  }

  async cleanupOldReviews(weeksToKeep: number = 12): Promise<number> {
    const db = databaseManager.getDatabase();
    
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - (weeksToKeep * 7));
      
      const result = await db.run(`
        DELETE FROM reviews 
        WHERE date < ?
      `, [cutoffDate.toISOString()]);
      
      logger.info('Cleaned up old reviews', {
        deletedCount: result.changes || 0,
        cutoffDate: cutoffDate.toISOString()
      });
      
      return result.changes || 0;
    } catch (error) {
      logger.error('Failed to cleanup old reviews', error);
      throw error;
    }
  }
}
