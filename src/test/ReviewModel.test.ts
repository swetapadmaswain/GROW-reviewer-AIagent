import { ReviewModel } from '../models/Review.js';
import { Review } from '../types/index.js';

describe('ReviewModel', () => {
  const validReviewData: Partial<Review> = {
    rating: 5,
    title: 'Great app!',
    text: 'This is an amazing app that works perfectly.',
    date: new Date(),
    source: 'app_store',
    version: '1.0.0',
    device: 'iPhone 14',
    helpfulness: 42,
  };

  describe('constructor', () => {
    it('should create a valid review with all required fields', () => {
      const review = new ReviewModel(validReviewData);
      
      expect(review.id).toBeDefined();
      expect(review.rating).toBe(5);
      expect(review.title).toBe('Great app!');
      expect(review.text).toBe('This is an amazing app that works perfectly.');
      expect(review.source).toBe('app_store');
      expect(review.processed).toBe(false);
      expect(review.createdAt).toBeInstanceOf(Date);
      expect(review.updatedAt).toBeInstanceOf(Date);
    });

    it('should generate an ID if not provided', () => {
      const review = new ReviewModel(validReviewData);
      expect(review.id).toMatch(/^review_\d+_[a-z0-9]+$/);
    });

    it('should use provided ID if given', () => {
      const review = new ReviewModel({ ...validReviewData, id: 'test-id' });
      expect(review.id).toBe('test-id');
    });
  });

  describe('validate', () => {
    it('should pass validation for valid review data', () => {
      const errors = ReviewModel.validate(validReviewData);
      expect(errors).toHaveLength(0);
    });

    it('should fail validation for invalid rating', () => {
      const errors = ReviewModel.validate({ ...validReviewData, rating: 6 });
      expect(errors).toContain('Rating must be between 1 and 5');
    });

    it('should fail validation for empty title', () => {
      const errors = ReviewModel.validate({ ...validReviewData, title: '' });
      expect(errors).toContain('Title is required');
    });

    it('should fail validation for empty text', () => {
      const errors = ReviewModel.validate({ ...validReviewData, text: '' });
      expect(errors).toContain('Review text is required');
    });

    it('should fail validation for invalid source', () => {
      const errors = ReviewModel.validate({ ...validReviewData, source: 'invalid' as any });
      expect(errors).toContain('Source must be either "app_store" or "play_store"');
    });
  });

  describe('utility methods', () => {
    let review: ReviewModel;

    beforeEach(() => {
      review = new ReviewModel(validReviewData);
    });

    it('should get word count correctly', () => {
      expect(review.getWordCount()).toBe(8);
    });

    it('should get character count correctly', () => {
      expect(review.getCharacterCount()).toBe(44);
    });

    it('should identify positive reviews correctly', () => {
      expect(review.isPositive()).toBe(true);
      expect(review.isNegative()).toBe(false);
      expect(review.isNeutral()).toBe(false);
    });

    it('should identify negative reviews correctly', () => {
      const negativeReview = new ReviewModel({ ...validReviewData, rating: 1 });
      expect(negativeReview.isPositive()).toBe(false);
      expect(negativeReview.isNegative()).toBe(true);
      expect(negativeReview.isNeutral()).toBe(false);
    });

    it('should identify neutral reviews correctly', () => {
      const neutralReview = new ReviewModel({ ...validReviewData, rating: 3 });
      expect(neutralReview.isPositive()).toBe(false);
      expect(neutralReview.isNegative()).toBe(false);
      expect(neutralReview.isNeutral()).toBe(true);
    });

    it('should update processed status', () => {
      const originalUpdatedAt = review.updatedAt;
      review.updateProcessed(true);
      
      expect(review.processed).toBe(true);
      expect(review.updatedAt).not.toBe(originalUpdatedAt);
    });
  });

  describe('serialization', () => {
    it('should convert to JSON correctly', () => {
      const review = new ReviewModel(validReviewData);
      const json = review.toJSON();
      
      expect(json).toMatchObject(validReviewData as Review);
      expect(json.id).toBeDefined();
      expect(json.processed).toBe(false);
      expect(json.createdAt).toBeInstanceOf(Date);
      expect(json.updatedAt).toBeInstanceOf(Date);
    });

    it('should create from JSON correctly', () => {
      const originalReview = new ReviewModel(validReviewData);
      const json = originalReview.toJSON();
      const newReview = ReviewModel.fromJSON(json);
      
      expect(newReview.id).toBe(originalReview.id);
      expect(newReview.rating).toBe(originalReview.rating);
      expect(newReview.title).toBe(originalReview.title);
      expect(newReview.text).toBe(originalReview.text);
      expect(newReview.source).toBe(originalReview.source);
    });
  });
});
