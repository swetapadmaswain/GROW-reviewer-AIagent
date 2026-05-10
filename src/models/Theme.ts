import { Theme } from '../types/index';
import { ReviewModel } from './Review';

export class ThemeModel implements Theme {
  id: string;
  name: string;
  description: string;
  reviews: ReviewModel[];
  sentiment: 'positive' | 'negative' | 'neutral';
  priority: number;
  keywords: string[];
  createdAt: Date;
  updatedAt: Date;

  constructor(data: Partial<Theme>) {
    this.id = data.id || this.generateId();
    this.name = data.name || '';
    this.description = data.description || '';
    this.reviews = (data.reviews || []).map(review => 
      review instanceof ReviewModel ? review : ReviewModel.fromJSON(review)
    );
    this.sentiment = data.sentiment || 'neutral';
    this.priority = data.priority || 0;
    this.keywords = data.keywords || [];
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  private generateId(): string {
    return `theme_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  static validate(theme: Partial<Theme>): string[] {
    const errors: string[] = [];

    if (!theme.name || theme.name.trim().length === 0) {
      errors.push('Theme name is required');
    }

    if (!theme.description || theme.description.trim().length === 0) {
      errors.push('Theme description is required');
    }

    if (!theme.sentiment || !['positive', 'negative', 'neutral'].includes(theme.sentiment)) {
      errors.push('Sentiment must be either "positive", "negative", or "neutral"');
    }

    if (typeof theme.priority !== 'number' || theme.priority < 0) {
      errors.push('Priority must be a non-negative number');
    }

    if (!Array.isArray(theme.keywords)) {
      errors.push('Keywords must be an array');
    }

    return errors;
  }

  toJSON(): Theme {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      reviews: this.reviews.map(review => review.toJSON()),
      sentiment: this.sentiment,
      priority: this.priority,
      keywords: this.keywords,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  static fromJSON(json: Theme): ThemeModel {
    return new ThemeModel(json);
  }

  addReview(review: ReviewModel): void {
    if (!this.reviews.find(r => r.id === review.id)) {
      this.reviews.push(review);
      this.recalculateSentiment();
      this.updatedAt = new Date();
    }
  }

  removeReview(reviewId: string): void {
    this.reviews = this.reviews.filter(review => review.id !== reviewId);
    this.recalculateSentiment();
    this.updatedAt = new Date();
  }

  private recalculateSentiment(): void {
    if (this.reviews.length === 0) {
      this.sentiment = 'neutral';
      return;
    }

    const positiveCount = this.reviews.filter(review => review.isPositive()).length;
    const negativeCount = this.reviews.filter(review => review.isNegative()).length;
    const neutralCount = this.reviews.filter(review => review.isNeutral()).length;

    if (positiveCount > negativeCount && positiveCount > neutralCount) {
      this.sentiment = 'positive';
    } else if (negativeCount > positiveCount && negativeCount > neutralCount) {
      this.sentiment = 'negative';
    } else {
      this.sentiment = 'neutral';
    }
  }

  getReviewCount(): number {
    return this.reviews.length;
  }

  getAverageRating(): number {
    if (this.reviews.length === 0) return 0;
    const sum = this.reviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / this.reviews.length;
  }

  getSentimentDistribution(): { positive: number; negative: number; neutral: number } {
    return {
      positive: this.reviews.filter(review => review.isPositive()).length,
      negative: this.reviews.filter(review => review.isNegative()).length,
      neutral: this.reviews.filter(review => review.isNeutral()).length,
    };
  }

  updatePriority(newPriority: number): void {
    this.priority = newPriority;
    this.updatedAt = new Date();
  }

  addKeyword(keyword: string): void {
    if (!this.keywords.includes(keyword)) {
      this.keywords.push(keyword);
      this.updatedAt = new Date();
    }
  }

  removeKeyword(keyword: string): void {
    this.keywords = this.keywords.filter(k => k !== keyword);
    this.updatedAt = new Date();
  }

  getTopReviews(limit: number = 5): ReviewModel[] {
    return this.reviews
      .sort((a, b) => b.helpfulness - a.helpfulness)
      .slice(0, limit);
  }

  getRecentReviews(days: number = 30): ReviewModel[] {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    return this.reviews.filter(review => review.date >= cutoffDate);
  }
}
