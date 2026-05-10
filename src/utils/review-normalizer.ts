import { Review } from '../types/index.js';
import { logger } from './logger.js';

export interface NormalizationResult {
  isValid: boolean;
  normalizedReview?: Review;
  rejectionReasons: string[];
  wordCount: number;
  hasEmojis: boolean;
  isEnglish: boolean;
  originalText: string;
  normalizedText: string;
}

export class ReviewNormalizer {
  // Emoji detection patterns
  private readonly emojiRegex = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;
  
  // Common non-English character patterns (simplified for performance)
  private readonly nonEnglishPatterns = [
    /[\u4e00-\u9fff]/g, // Chinese characters
    /[\u0400-\u04ff]/g, // Cyrillic characters
    /[\u0590-\u05ff]/g, // Arabic characters
    /[\u0600-\u06ff]/g, // Arabic characters
    /[\u0900-\u097f]/g, // Devanagari characters
    /[\u0e00-\u0e7f]/g, // Thai characters
  ];

  // Common English words for language detection
  private readonly commonEnglishWords = [
    'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have',
    'i', 'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you',
    'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they',
    'we', 'say', 'her', 'she', 'or', 'an', 'will', 'my',
    'one', 'all', 'would', 'there', 'their', 'what', 'so',
    'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go',
    'me', 'when', 'make', 'can', 'like', 'time', 'no', 'just',
    'him', 'know', 'take', 'people', 'into', 'year', 'your', 'good',
    'some', 'could', 'them', 'see', 'other', 'than', 'then', 'now',
    'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back',
    'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well',
    'way', 'even', 'new', 'want', 'because', 'any', 'these', 'give',
    'day', 'most', 'us', 'is', 'was', 'are', 'been', 'has',
    'had', 'were', 'said', 'did', 'get', 'may', 'am', 'very',
    'great', 'much', 'more', 'many', 'must', 'does', 'go', 'did',
    'try', 'going', 'ask', 'need', 'feel', 'seem', 'keep', 'leave',
    'put', 'seems', 'found', 'still', 'between', 'might', 'never',
    'place', 'right', 'too', 'here', 'change', 'old', 'tell',
    'why', 'things', 'help', 'show', 'large', 'turn', 'move',
    'kind', 'hand', 'life', 'again', 'off', 'away', 'went',
    'old', 'number', 'great', 'tell', 'men', 'say', 'small',
    'every', 'found', 'still', 'between', 'might', 'never', 'place',
    'right', 'too', 'here', 'change', 'old', 'tell', 'why',
    'things', 'help', 'show', 'large', 'turn', 'move', 'kind',
    'hand', 'life', 'again', 'off', 'away', 'went', 'old',
    'number', 'great', 'tell', 'men', 'say', 'small', 'every'
  ];

  normalizeReview(review: Review): NormalizationResult {
    const rejectionReasons: string[] = [];
    const originalText = `${review.title} ${review.text}`;
    
    // 1. Check word count
    const wordCount = this.countWords(originalText);
    if (wordCount < 6) {
      rejectionReasons.push(`Review too short: ${wordCount} words (minimum 6 required)`);
    }

    // 2. Check for emojis
    const hasEmojis = this.hasEmojis(originalText);
    if (hasEmojis) {
      rejectionReasons.push('Review contains emojis');
    }

    // 3. Check if English
    const isEnglish = this.isEnglish(originalText);
    if (!isEnglish) {
      rejectionReasons.push('Review is not in English');
    }

    const isValid = rejectionReasons.length === 0;
    let normalizedText = originalText;

    // Apply normalization if valid
    if (isValid) {
      normalizedText = this.applyNormalization(originalText);
    }

    const result: NormalizationResult = {
      isValid,
      normalizedReview: isValid ? {
        ...review,
        title: this.extractTitle(normalizedText),
        text: this.extractText(normalizedText)
      } : undefined,
      rejectionReasons,
      wordCount,
      hasEmojis,
      isEnglish,
      originalText,
      normalizedText
    };

    logger.debug('Review normalization completed', {
      reviewId: review.id,
      isValid,
      wordCount,
      hasEmojis,
      isEnglish,
      rejectionReasons
    });

    return result;
  }

  private countWords(text: string): number {
    // Remove extra whitespace and split by whitespace
    const cleanText = text.trim().replace(/\s+/g, ' ');
    const words = cleanText.split(/\s+/).filter(word => word.length > 0);
    return words.length;
  }

  private hasEmojis(text: string): boolean {
    // Test for emojis using multiple patterns
    const emojiMatches = text.match(this.emojiRegex);
    return emojiMatches !== null && emojiMatches.length > 0;
  }

  private isEnglish(text: string): boolean {
    // Method 1: Check for non-English characters
    const hasNonEnglishChars = this.nonEnglishPatterns.some(pattern => pattern.test(text));
    if (hasNonEnglishChars) {
      return false;
    }

    // Method 2: Check for common English words (at least 30% of words should be common English)
    const words = text.toLowerCase().split(/\s+/).filter(word => word.length > 2);
    if (words.length === 0) return false;

    const englishWordCount = words.filter(word => 
      this.commonEnglishWords.includes(word)
    ).length;

    const englishRatio = englishWordCount / words.length;
    
    // Consider English if at least 20% of words are common English words
    return englishRatio >= 0.2;
  }

  private applyNormalization(text: string): string {
    let normalized = text;

    // 1. Remove emojis
    normalized = normalized.replace(this.emojiRegex, '');

    // 2. Normalize whitespace
    normalized = normalized.replace(/\s+/g, ' ').trim();

    // 3. Remove excessive punctuation
    normalized = normalized.replace(/([!?.]){2,}/g, '$1');

    // 4. Normalize case (keep original case for now, but could be configurable)
    // normalized = normalized.toLowerCase();

    return normalized;
  }

  private extractTitle(fullText: string): string {
    // Extract first sentence or first 50 characters as title
    const sentences = fullText.split(/[.!?]+/);
    const firstSentence = sentences[0].trim();
    
    if (firstSentence.length <= 50) {
      return firstSentence;
    }
    
    // If first sentence is too long, truncate at word boundary
    const truncated = firstSentence.substring(0, 47);
    const lastSpace = truncated.lastIndexOf(' ');
    return lastSpace > 0 ? truncated.substring(0, lastSpace) + '...' : truncated + '...';
  }

  private extractText(fullText: string): string {
    // Extract everything after the title (first sentence)
    const sentences = fullText.split(/[.!?]+/);
    if (sentences.length <= 1) {
      return fullText;
    }
    
    return sentences.slice(1).join('.').trim();
  }

  normalizeReviewsBatch(reviews: Review[]): {
    normalized: Review[];
    rejected: { review: Review; reasons: string[] }[];
    statistics: {
      total: number;
      accepted: number;
      rejected: number;
      rejectionReasons: Record<string, number>;
      averageWordCount: number;
      emojiCount: number;
      nonEnglishCount: number;
    };
  } {
    const normalized: Review[] = [];
    const rejected: { review: Review; reasons: string[] }[] = [];
    const statistics = {
      total: reviews.length,
      accepted: 0,
      rejected: 0,
      rejectionReasons: {} as Record<string, number>,
      averageWordCount: 0,
      emojiCount: 0,
      nonEnglishCount: 0
    };

    let totalWordCount = 0;

    reviews.forEach(review => {
      const result = this.normalizeReview(review);
      
      if (result.isValid && result.normalizedReview) {
        normalized.push(result.normalizedReview);
        statistics.accepted++;
        totalWordCount += result.wordCount;
      } else {
        rejected.push({ review, reasons: result.rejectionReasons });
        statistics.rejected++;
        
        // Track rejection reasons
        result.rejectionReasons.forEach(reason => {
          statistics.rejectionReasons[reason] = (statistics.rejectionReasons[reason] || 0) + 1;
        });
      }

      if (result.hasEmojis) statistics.emojiCount++;
      if (!result.isEnglish) statistics.nonEnglishCount++;
    });

    statistics.averageWordCount = reviews.length > 0 ? totalWordCount / reviews.length : 0;

    logger.info('Batch review normalization completed', {
      total: statistics.total,
      accepted: statistics.accepted,
      rejected: statistics.rejected,
      acceptanceRate: `${((statistics.accepted / statistics.total) * 100).toFixed(1)}%`
    });

    return { normalized, rejected, statistics };
  }

  getNormalizationStats(reviews: Review[]): {
    wordCountDistribution: Record<string, number>;
    emojiStats: { withEmojis: number; withoutEmojis: number };
    languageStats: { english: number; nonEnglish: number };
    qualityScore: number;
  } {
    const wordCountDistribution: Record<string, number> = {
      '1-5': 0,
      '6-10': 0,
      '11-20': 0,
      '21-50': 0,
      '50+': 0
    };

    let emojiCount = 0;
    let englishCount = 0;

    reviews.forEach(review => {
      const fullText = `${review.title} ${review.text}`;
      const wordCount = this.countWords(fullText);
      const hasEmojis = this.hasEmojis(fullText);
      const isEnglish = this.isEnglish(fullText);

      // Word count distribution
      if (wordCount <= 5) wordCountDistribution['1-5']++;
      else if (wordCount <= 10) wordCountDistribution['6-10']++;
      else if (wordCount <= 20) wordCountDistribution['11-20']++;
      else if (wordCount <= 50) wordCountDistribution['21-50']++;
      else wordCountDistribution['50+']++;

      if (hasEmojis) emojiCount++;
      if (isEnglish) englishCount++;
    });

    const totalReviews = reviews.length;
    const qualityScore = this.calculateQualityScore(
      englishCount / totalReviews,
      (totalReviews - emojiCount) / totalReviews,
      this.getAverageWordCount(reviews)
    );

    return {
      wordCountDistribution,
      emojiStats: {
        withEmojis: emojiCount,
        withoutEmojis: totalReviews - emojiCount
      },
      languageStats: {
        english: englishCount,
        nonEnglish: totalReviews - englishCount
      },
      qualityScore
    };
  }

  private calculateQualityScore(
    englishRatio: number,
    noEmojiRatio: number,
    avgWordCount: number
  ): number {
    // Quality score based on meeting criteria
    const englishScore = Math.min(englishRatio * 100, 100); // Max 100 if all English
    const noEmojiScore = Math.min(noEmojiRatio * 100, 100); // Max 100 if no emojis
    const wordCountScore = Math.min((avgWordCount / 6) * 100, 100); // Max 100 if 6+ words average
    
    // Weighted average (English is most important)
    return Math.round(
      (englishScore * 0.5) + 
      (noEmojiScore * 0.3) + 
      (wordCountScore * 0.2)
    );
  }

  private getAverageWordCount(reviews: Review[]): number {
    const totalWords = reviews.reduce((sum, review) => {
      const fullText = `${review.title} ${review.text}`;
      return sum + this.countWords(fullText);
    }, 0);
    
    return reviews.length > 0 ? totalWords / reviews.length : 0;
  }

  // Helper method to clean and normalize text for display
  cleanTextForDisplay(text: string): string {
    return this.applyNormalization(text);
  }

  // Helper method to validate if text meets basic criteria
  meetsBasicCriteria(text: string): boolean {
    const wordCount = this.countWords(text);
    const hasEmojis = this.hasEmojis(text);
    const isEnglish = this.isEnglish(text);
    
    return wordCount >= 6 && !hasEmojis && isEnglish;
  }
}

// Singleton instance
export const reviewNormalizer = new ReviewNormalizer();
