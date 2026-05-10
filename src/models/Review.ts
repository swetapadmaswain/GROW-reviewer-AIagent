import { Review } from '../types/index';

export class ReviewModel implements Review {
  id: string;
  rating: number;
  title: string;
  text: string;
  date: Date;
  source: 'app_store' | 'play_store';
  version?: string;
  device?: string;
  helpfulness?: number;
  processed: boolean;
  createdAt: Date;
  updatedAt: Date;

  constructor(data: Partial<Review>) {
    this.id = data.id || this.generateId();
    this.rating = data.rating || 0;
    this.title = data.title || '';
    this.text = data.text || '';
    this.date = data.date || new Date();
    this.source = data.source || 'app_store';
    this.version = data.version;
    this.device = data.device;
    this.helpfulness = data.helpfulness;
    this.processed = data.processed || false;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  private generateId(): string {
    return `review_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  static validate(review: Partial<Review>): string[] {
    const errors: string[] = [];

    if (!review.rating || review.rating < 1 || review.rating > 5) {
      errors.push('Rating must be between 1 and 5');
    }

    if (!review.title || review.title.trim().length === 0) {
      errors.push('Title is required');
    }

    if (!review.text || review.text.trim().length === 0) {
      errors.push('Review text is required');
    }

    if (!review.date) {
      errors.push('Review date is required');
    }

    if (!review.source || !['app_store', 'play_store'].includes(review.source)) {
      errors.push('Source must be either "app_store" or "play_store"');
    }

    return errors;
  }

  toJSON(): Review {
    return {
      id: this.id,
      rating: this.rating,
      title: this.title,
      text: this.text,
      date: this.date,
      source: this.source,
      version: this.version,
      device: this.device,
      helpfulness: this.helpfulness,
      processed: this.processed,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  static fromJSON(json: Review): ReviewModel {
    return new ReviewModel(json);
  }

  updateProcessed(processed: boolean): void {
    this.processed = processed;
    this.updatedAt = new Date();
  }

  getWordCount(): number {
    return this.text.split(/\s+/).length;
  }

  getCharacterCount(): number {
    return this.text.length;
  }

  isPositive(): boolean {
    return this.rating >= 4;
  }

  isNegative(): boolean {
    return this.rating <= 2;
  }

  isNeutral(): boolean {
    return this.rating === 3;
  }
}
