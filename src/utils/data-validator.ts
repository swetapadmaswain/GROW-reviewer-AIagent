import Joi from 'joi';
import { Review, Theme, WeeklyPulse, ActionItem, ReviewFetchOptions } from '../types/index';
import { logger } from './logger';

export class DataValidator {
  // Review validation schema
  private readonly reviewSchema = Joi.object({
    id: Joi.string().required(),
    rating: Joi.number().integer().min(1).max(5).required(),
    title: Joi.string().min(1).max(500).required(),
    text: Joi.string().min(1).max(10000).required(),
    date: Joi.date().required(),
    source: Joi.string().valid('app_store', 'play_store').required(),
    version: Joi.string().optional(),
    device: Joi.string().optional(),
    helpfulness: Joi.number().integer().min(0).optional(),
    processed: Joi.boolean().default(false),
    createdAt: Joi.date().default(() => new Date()),
    updatedAt: Joi.date().default(() => new Date()),
  });

  // Theme validation schema
  private readonly themeSchema = Joi.object({
    id: Joi.string().required(),
    name: Joi.string().min(1).max(100).required(),
    description: Joi.string().min(1).max(500).required(),
    reviews: Joi.array().items(Joi.object()).default([]),
    sentiment: Joi.string().valid('positive', 'negative', 'neutral').required(),
    priority: Joi.number().integer().min(0).default(0),
    keywords: Joi.array().items(Joi.string()).default([]),
    createdAt: Joi.date().default(() => new Date()),
    updatedAt: Joi.date().default(() => new Date()),
  });

  // Action item validation schema
  private readonly actionItemSchema = Joi.object({
    id: Joi.string().required(),
    description: Joi.string().min(1).max(1000).required(),
    priority: Joi.string().valid('high', 'medium', 'low').required(),
    themeId: Joi.string().required(),
    status: Joi.string().valid('pending', 'in_progress', 'completed').default('pending'),
    createdAt: Joi.date().default(() => new Date()),
    updatedAt: Joi.date().default(() => new Date()),
  });

  // Weekly pulse validation schema
  private readonly weeklyPulseSchema = Joi.object({
    id: Joi.string().required(),
    week: Joi.date().required(),
    topThemes: Joi.array().items(Joi.object()).default([]),
    userQuotes: Joi.array().items(Joi.string().min(1).max(1000)).default([]),
    actionItems: Joi.array().items(Joi.object()).default([]),
    documentId: Joi.string().optional(),
    emailId: Joi.string().optional(),
    status: Joi.string().valid('draft', 'generated', 'sent').default('draft'),
    createdAt: Joi.date().default(() => new Date()),
    updatedAt: Joi.date().default(() => new Date()),
  });

  // Review fetch options validation schema
  private readonly reviewFetchOptionsSchema = Joi.object({
    startDate: Joi.date().required(),
    endDate: Joi.date().min(Joi.ref('startDate')).required(),
    source: Joi.string().valid('app_store', 'play_store', 'both').default('both'),
    minRating: Joi.number().integer().min(1).max(5).optional(),
    maxRating: Joi.number().integer().min(1).max(5).optional(),
    limit: Joi.number().integer().min(1).max(10000).optional(),
  });

  validateReview(review: Partial<Review>): { isValid: boolean; errors: string[]; sanitized?: Review } {
    const { error, value } = this.reviewSchema.validate(review, { 
      abortEarly: false,
      stripUnknown: true 
    });

    if (error) {
      const errors = error.details.map(detail => detail.message);
      logger.warn('Review validation failed', { errors, review });
      return { isValid: false, errors };
    }

    // Additional business logic validation
    const businessErrors = this.validateReviewBusinessRules(value);
    if (businessErrors.length > 0) {
      logger.warn('Review business validation failed', { errors: businessErrors, review: value });
      return { isValid: false, errors: businessErrors };
    }

    return { isValid: true, errors: [], sanitized: value as Review };
  }

  validateTheme(theme: Partial<Theme>): { isValid: boolean; errors: string[]; sanitized?: Theme } {
    const { error, value } = this.themeSchema.validate(theme, { 
      abortEarly: false,
      stripUnknown: true 
    });

    if (error) {
      const errors = error.details.map(detail => detail.message);
      logger.warn('Theme validation failed', { errors, theme });
      return { isValid: false, errors };
    }

    // Additional business logic validation
    const businessErrors = this.validateThemeBusinessRules(value);
    if (businessErrors.length > 0) {
      logger.warn('Theme business validation failed', { errors: businessErrors, theme: value });
      return { isValid: false, errors: businessErrors };
    }

    return { isValid: true, errors: [], sanitized: value as Theme };
  }

  validateActionItem(actionItem: Partial<ActionItem>): { isValid: boolean; errors: string[]; sanitized?: ActionItem } {
    const { error, value } = this.actionItemSchema.validate(actionItem, { 
      abortEarly: false,
      stripUnknown: true 
    });

    if (error) {
      const errors = error.details.map(detail => detail.message);
      logger.warn('Action item validation failed', { errors, actionItem });
      return { isValid: false, errors };
    }

    // Additional business logic validation
    const businessErrors = this.validateActionItemBusinessRules(value);
    if (businessErrors.length > 0) {
      logger.warn('Action item business validation failed', { errors: businessErrors, actionItem: value });
      return { isValid: false, errors: businessErrors };
    }

    return { isValid: true, errors: [], sanitized: value as ActionItem };
  }

  validateWeeklyPulse(pulse: Partial<WeeklyPulse>): { isValid: boolean; errors: string[]; sanitized?: WeeklyPulse } {
    const { error, value } = this.weeklyPulseSchema.validate(pulse, { 
      abortEarly: false,
      stripUnknown: true 
    });

    if (error) {
      const errors = error.details.map(detail => detail.message);
      logger.warn('Weekly pulse validation failed', { errors, pulse });
      return { isValid: false, errors };
    }

    // Additional business logic validation
    const businessErrors = this.validateWeeklyPulseBusinessRules(value);
    if (businessErrors.length > 0) {
      logger.warn('Weekly pulse business validation failed', { errors: businessErrors, pulse: value });
      return { isValid: false, errors: businessErrors };
    }

    return { isValid: true, errors: [], sanitized: value as WeeklyPulse };
  }

  validateReviewFetchOptions(options: Partial<ReviewFetchOptions>): { isValid: boolean; errors: string[]; sanitized?: ReviewFetchOptions } {
    const { error, value } = this.reviewFetchOptionsSchema.validate(options, { 
      abortEarly: false,
      stripUnknown: true 
    });

    if (error) {
      const errors = error.details.map(detail => detail.message);
      logger.warn('Review fetch options validation failed', { errors, options });
      return { isValid: false, errors };
    }

    // Additional business logic validation
    if (value.minRating && value.maxRating && value.minRating > value.maxRating) {
      return { isValid: false, errors: ['minRating cannot be greater than maxRating'] };
    }

    return { isValid: true, errors: [], sanitized: value as ReviewFetchOptions };
  }

  private validateReviewBusinessRules(review: Review): string[] {
    const errors: string[] = [];

    // Check for reasonable date ranges
    const now = new Date();
    const oneYearAgo = new Date(now.getTime() - (365 * 24 * 60 * 60 * 1000));
    
    if (review.date > now) {
      errors.push('Review date cannot be in the future');
    }
    
    if (review.date < oneYearAgo) {
      errors.push('Review date is too old (more than 1 year)');
    }

    // Check for reasonable content length
    if (review.text.length < 10) {
      errors.push('Review text is too short (minimum 10 characters)');
    }

    if (review.text.length > 5000) {
      errors.push('Review text is too long (maximum 5000 characters)');
    }

    // Check for spam patterns
    if (this.isSpamContent(review.text)) {
      errors.push('Review content appears to be spam');
    }

    return errors;
  }

  private validateThemeBusinessRules(theme: Theme): string[] {
    const errors: string[] = [];

    // Check for reasonable theme name
    if (theme.name.length < 3) {
      errors.push('Theme name is too short (minimum 3 characters)');
    }

    if (theme.name.length > 50) {
      errors.push('Theme name is too long (maximum 50 characters)');
    }

    // Check for reasonable description
    if (theme.description.length < 10) {
      errors.push('Theme description is too short (minimum 10 characters)');
    }

    if (theme.description.length > 500) {
      errors.push('Theme description is too long (maximum 500 characters)');
    }

    // Check for reasonable keyword count
    if (theme.keywords.length > 20) {
      errors.push('Too many keywords (maximum 20)');
    }

    return errors;
  }

  private validateActionItemBusinessRules(actionItem: ActionItem): string[] {
    const errors: string[] = [];

    // Check for reasonable description length
    if (actionItem.description.length < 10) {
      errors.push('Action item description is too short (minimum 10 characters)');
    }

    if (actionItem.description.length > 500) {
      errors.push('Action item description is too long (maximum 500 characters)');
    }

    // Check for actionable language
    if (!this.isActionable(actionItem.description)) {
      errors.push('Action item description should be actionable and specific');
    }

    return errors;
  }

  private validateWeeklyPulseBusinessRules(pulse: WeeklyPulse): string[] {
    const errors: string[] = [];

    // Check for reasonable theme count
    if (pulse.topThemes.length > 5) {
      errors.push('Too many top themes (maximum 5)');
    }

    // Check for reasonable quote count
    if (pulse.userQuotes.length > 10) {
      errors.push('Too many user quotes (maximum 10)');
    }

    // Check for reasonable action item count
    if (pulse.actionItems.length > 20) {
      errors.push('Too many action items (maximum 20)');
    }

    // Check word count
    const wordCount = this.calculateWordCount(pulse);
    if (wordCount > 250) {
      errors.push('Weekly pulse is too long (maximum 250 words)');
    }

    return errors;
  }

  private isSpamContent(text: string): boolean {
    const spamIndicators = [
      /click here/gi,
      /buy now/gi,
      /free money/gi,
      /winner/gi,
      /congratulations/gi,
      /limited time/gi,
      /act now/gi,
    ];

    return spamIndicators.some(indicator => indicator.test(text));
  }

  private isActionable(description: string): boolean {
    const actionWords = [
      'improve', 'fix', 'add', 'remove', 'update', 'enhance', 
      'implement', 'create', 'develop', 'optimize', 'refactor',
      'investigate', 'research', 'analyze', 'review', 'test'
    ];

    return actionWords.some(word => description.toLowerCase().includes(word));
  }

  private calculateWordCount(pulse: WeeklyPulse): number {
    const quotesWords = pulse.userQuotes.join(' ').split(/\s+/).length;
    const actionWords = pulse.actionItems.reduce((acc, action) => 
      acc + action.description.split(/\s+/).length, 0);
    return quotesWords + actionWords;
  }

  // Batch validation
  validateReviewsBatch(reviews: Partial<Review>[]): {
    valid: Review[];
    invalid: { review: Partial<Review>; errors: string[] }[];
  } {
    const valid: Review[] = [];
    const invalid: { review: Partial<Review>; errors: string[] }[] = [];

    reviews.forEach(review => {
      const result = this.validateReview(review);
      if (result.isValid && result.sanitized) {
        valid.push(result.sanitized);
      } else {
        invalid.push({ review, errors: result.errors });
      }
    });

    logger.info('Batch review validation completed', {
      total: reviews.length,
      valid: valid.length,
      invalid: invalid.length
    });

    return { valid, invalid };
  }

  validateThemesBatch(themes: Partial<Theme>[]): {
    valid: Theme[];
    invalid: { theme: Partial<Theme>; errors: string[] }[];
  } {
    const valid: Theme[] = [];
    const invalid: { theme: Partial<Theme>; errors: string[] }[] = [];

    themes.forEach(theme => {
      const result = this.validateTheme(theme);
      if (result.isValid && result.sanitized) {
        valid.push(result.sanitized);
      } else {
        invalid.push({ theme, errors: result.errors });
      }
    });

    logger.info('Batch theme validation completed', {
      total: themes.length,
      valid: valid.length,
      invalid: invalid.length
    });

    return { valid, invalid };
  }
}

// Singleton instance
export const dataValidator = new DataValidator();
