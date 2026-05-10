import { ReviewFetchService } from '../services/review-fetching/ReviewFetchService.js';
import { ReviewFetchOptions } from '../types/index.js';

describe('ReviewFetchService', () => {
  let service: ReviewFetchService;

  beforeEach(() => {
    service = new ReviewFetchService();
  });

  describe('fetchReviews', () => {
    it('should fetch reviews from both sources', async () => {
      const options: ReviewFetchOptions = {
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        endDate: new Date(),
        source: 'both',
      };

      const reviews = await service.fetchReviews(options);
      
      expect(reviews).toBeDefined();
      expect(Array.isArray(reviews)).toBe(true);
      expect(reviews.length).toBeGreaterThan(0);
      
      // Verify all reviews are within date range
      reviews.forEach(review => {
        expect(review.date).toBeInstanceOf(Date);
        expect(review.date >= options.startDate).toBe(true);
        expect(review.date <= options.endDate).toBe(true);
      });
    });

    it('should fetch only App Store reviews', async () => {
      const options: ReviewFetchOptions = {
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        endDate: new Date(),
        source: 'app_store',
      };

      const reviews = await service.fetchReviews(options);
      
      expect(reviews.every(review => review.source === 'app_store')).toBe(true);
    });

    it('should fetch only Play Store reviews', async () => {
      const options: ReviewFetchOptions = {
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        endDate: new Date(),
        source: 'play_store',
      };

      const reviews = await service.fetchReviews(options);
      
      expect(reviews.every(review => review.source === 'play_store')).toBe(true);
    });

    it('should apply rating filters', async () => {
      const options: ReviewFetchOptions = {
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        endDate: new Date(),
        source: 'both',
        minRating: 4,
        maxRating: 5,
      };

      const reviews = await service.fetchReviews(options);
      
      expect(reviews.every(review => review.rating >= 4 && review.rating <= 5)).toBe(true);
    });

    it('should apply limit filter', async () => {
      const options: ReviewFetchOptions = {
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        endDate: new Date(),
        source: 'both',
        limit: 2,
      };

      const reviews = await service.fetchReviews(options);
      
      expect(reviews.length).toBeLessThanOrEqual(2);
    });
  });

  describe('filterReviews', () => {
    const mockReviews = [
      {
        id: '1',
        rating: 5,
        title: 'Great app',
        text: 'Amazing app!',
        date: new Date(),
        source: 'app_store' as const,
        processed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: '2',
        rating: 2,
        title: 'Bad app',
        text: 'Terrible app!',
        date: new Date(),
        source: 'play_store' as const,
        processed: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: '3',
        rating: 4,
        title: 'Good app',
        text: 'Nice app!',
        date: new Date(),
        source: 'app_store' as const,
        processed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    it('should filter by source', () => {
      const filtered = service.filterReviews(mockReviews, { source: 'app_store' });
      
      expect(filtered).toHaveLength(2);
      expect(filtered.every(review => review.source === 'app_store')).toBe(true);
    });

    it('should filter by rating', () => {
      const filtered = service.filterReviews(mockReviews, { minRating: 4 });
      
      expect(filtered).toHaveLength(2);
      expect(filtered.every(review => review.rating >= 4)).toBe(true);
    });

    it('should filter by processed status', () => {
      const filtered = service.filterReviews(mockReviews, { processed: false });
      
      expect(filtered).toHaveLength(2);
      expect(filtered.every(review => review.processed === false)).toBe(true);
    });

    it('should filter by multiple criteria', () => {
      const filtered = service.filterReviews(mockReviews, {
        source: 'app_store',
        minRating: 4,
        processed: false,
      });
      
      expect(filtered).toHaveLength(2);
      expect(filtered.every(review => 
        review.source === 'app_store' && 
        review.rating >= 4 && 
        review.processed === false
      )).toBe(true);
    });

    it('should filter by date range', () => {
      const today = new Date();
      const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
      const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

      const filtered = service.filterReviews(mockReviews, {
        dateRange: {
          start: yesterday.toISOString(),
          end: tomorrow.toISOString(),
        },
      });
      
      expect(filtered).toHaveLength(3); // All reviews are within range
    });
  });

  describe('getAllReviews', () => {
    it('should return all reviews from database', async () => {
      const reviews = await service.getAllReviews();
      
      expect(reviews).toBeDefined();
      expect(Array.isArray(reviews)).toBe(true);
    });
  });

  describe('getReviewsByDateRange', () => {
    it('should return reviews within date range', async () => {
      const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const endDate = new Date();
      
      const reviews = await service.getReviewsByDateRange(startDate, endDate);
      
      expect(reviews).toBeDefined();
      expect(Array.isArray(reviews)).toBe(true);
      
      reviews.forEach(review => {
        expect(review.date).toBeInstanceOf(Date);
        expect(review.date >= startDate).toBe(true);
        expect(review.date <= endDate).toBe(true);
      });
    });
  });

  describe('markReviewsAsProcessed', () => {
    it('should mark reviews as processed', async () => {
      const reviewIds = ['test-review-1', 'test-review-2'];
      
      // This should not throw an error
      await expect(service.markReviewsAsProcessed(reviewIds)).resolves.not.toThrow();
    });
  });
});
