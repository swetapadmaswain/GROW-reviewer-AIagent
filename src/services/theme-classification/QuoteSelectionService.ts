import { Review, Theme } from '../../types/index.js';
import { groqLLMService } from './GroqLLMService.js';
import { groqRateLimiter } from './RateLimiter.js';
import { logger } from '../../utils/logger.js';

export interface QuoteSelectionConfig {
  maxQuotesPerTheme: number;
  maxQuoteLength: number;
  minHelpfulness: number;
  diversityRatio: number;
  relevanceThreshold: number;
}

export interface QuoteCandidate {
  reviewId: string;
  text: string;
  rating: number;
  helpfulness: number;
  sentiment: string;
  relevanceScore: number;
  diversityScore: number;
  finalScore: number;
}

export interface QuoteSelectionResult {
  quotes: Array<{
    text: string;
    theme: string;
    rating: number;
    sentiment: string;
    reviewId: string;
    relevanceScore: number;
  }>;
  metrics: {
    totalThemes: number;
    totalQuotes: number;
    averageRelevanceScore: number;
    diversityScore: number;
    processingTime: number;
  };
}

export class QuoteSelectionService {
  private config: QuoteSelectionConfig;
  
  constructor(config?: Partial<QuoteSelectionConfig>) {
    this.config = {
      maxQuotesPerTheme: 2,
      maxQuoteLength: 50,
      minHelpfulness: 5,
      diversityRatio: 0.3,
      relevanceThreshold: 0.7,
      ...config
    };
  }

  async selectQuotes(themes: Theme[]): Promise<QuoteSelectionResult> {
    const startTime = Date.now();
    logger.info('Starting quote selection', {
      totalThemes: themes.length,
      maxQuotesPerTheme: this.config.maxQuotesPerTheme
    });

    try {
      const allQuotes: QuoteSelectionResult['quotes'] = [];
      
      // Process themes in batches to respect rate limits
      for (let i = 0; i < themes.length; i++) {
        const theme = themes[i];
        
        logger.debug(`Selecting quotes for theme: ${theme.name}`, {
          reviewCount: theme.reviews.length,
          sentiment: theme.sentiment
        });

        // Check rate limits
        await groqRateLimiter.waitForAvailability();
        const rateLimitStatus = groqRateLimiter.canMakeRequest(800);
        
        if (!rateLimitStatus.isRateLimited) {
          const themeQuotes = await this.selectQuotesForTheme(theme);
          allQuotes.push(...themeQuotes);
          
          // Record token usage
          groqRateLimiter.recordRequest({
            promptTokens: 600,
            completionTokens: 200,
            totalTokens: 800
          });
        }

        // Add delay between themes
        if (i < themes.length - 1) {
          const delay = groqRateLimiter.getRecommendedDelay();
          await this.sleep(delay);
        }
      }

      const processingTime = Date.now() - startTime;
      const metrics = this.calculateSelectionMetrics(themes, allQuotes, processingTime);

      logger.info('Quote selection completed', {
        totalQuotes: allQuotes.length,
        averageRelevance: metrics.averageRelevanceScore,
        processingTime
      });

      return {
        quotes: allQuotes,
        metrics
      };

    } catch (error) {
      logger.error('Quote selection failed', error);
      throw error;
    }
  }

  private async selectQuotesForTheme(theme: Theme): Promise<QuoteSelectionResult['quotes']> {
    // Prepare candidates from theme reviews
    const candidates = this.prepareQuoteCandidates(theme);
    
    if (candidates.length === 0) {
      logger.warn(`No quote candidates found for theme: ${theme.name}`);
      return [];
    }

    try {
      // Use LLM for intelligent quote selection
      const llmResult = await groqLLMService.selectQuotes({
        theme: theme.name,
        reviews: candidates.map(c => ({
          id: c.reviewId,
          title: this.getReviewTitle(c.reviewId, theme.reviews),
          text: c.text,
          rating: c.rating,
          helpfulness: c.helpfulness,
          sentiment: c.sentiment
        })),
        maxQuotes: this.config.maxQuotesPerTheme,
        maxLength: this.config.maxQuoteLength
      });

      // Convert LLM results to our format
      const selectedQuotes = llmResult.quotes.map(quote => ({
        text: quote.text,
        theme: theme.name,
        rating: quote.rating,
        sentiment: quote.sentiment,
        reviewId: quote.reviewId,
        relevanceScore: quote.relevanceScore
      }));

      logger.debug('LLM quote selection completed', {
        themeName: theme.name,
        quotesSelected: selectedQuotes.length,
        averageRelevance: selectedQuotes.reduce((sum, q) => sum + q.relevanceScore, 0) / selectedQuotes.length
      });

      return selectedQuotes;

    } catch (error) {
      logger.error('LLM quote selection failed, using fallback', {
        themeName: theme.name,
        error: error.message
      });

      // Fallback to rule-based selection
      return this.selectQuotesFallback(candidates);
    }
  }

  private prepareQuoteCandidates(theme: Theme): QuoteCandidate[] {
    const candidates: QuoteCandidate[] = [];
    
    // Filter reviews by criteria
    const eligibleReviews = theme.reviews.filter(review => 
      (review.helpfulness || 0) >= this.config.minHelpfulness &&
      review.text.length >= 10 // Minimum quote length
    );

    for (const review of eligibleReviews) {
      // Extract potential quotes from review
      const quoteTexts = this.extractQuoteTexts(review);
      
      quoteTexts.forEach(text => {
        if (text.length <= this.config.maxQuoteLength) {
          const candidate: QuoteCandidate = {
            reviewId: review.id,
            text: text,
            rating: review.rating,
            helpfulness: review.helpfulness || 0,
            sentiment: review.sentiment || 'neutral',
            relevanceScore: 0,
            diversityScore: 0,
            finalScore: 0
          };
          candidates.push(candidate);
        }
      });
    }

    // Calculate scores for all candidates
    return this.scoreCandidates(candidates, theme);
  }

  private extractQuoteTexts(review: Review): string[] {
    const fullText = `${review.title} ${review.text}`;
    const quotes: string[] = [];

    // Split into sentences
    const sentences = fullText.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    // Extract meaningful phrases
    sentences.forEach(sentence => {
      const trimmed = sentence.trim();
      if (trimmed.length >= 10 && trimmed.length <= this.config.maxQuoteLength) {
        quotes.push(trimmed);
      }
    });

    // If no good sentences, use key phrases
    if (quotes.length === 0) {
      const keyPhrases = this.extractKeyPhrases(fullText);
      quotes.push(...keyPhrases);
    }

    return quotes;
  }

  private extractKeyPhrases(text: string): string[] {
    const phrases: string[] = [];
    
    // Common meaningful patterns
    const patterns = [
      /\b(great|excellent|amazing|love|perfect|awesome)\b/gi,
      /\b(slow|lag|crash|bug|error|issue|problem)\b/gi,
      /\b(easy to use|user friendly|intuitive|well designed)\b/gi,
      /\b(customer support|help service|response|ticket)\b/gi,
      /\b(feature|functionality|option|setting|tool)\b/gi
    ];

    patterns.forEach(pattern => {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(match => {
          const phrase = match.toLowerCase();
          if (phrase.length <= this.config.maxQuoteLength) {
            phrases.push(phrase);
          }
        });
      }
    });

    return phrases.slice(0, 3); // Limit to 3 key phrases
  }

  private scoreCandidates(candidates: QuoteCandidate[], theme: Theme): QuoteCandidate[] {
    return candidates.map(candidate => {
      // Relevance score based on helpfulness and rating
      const helpfulnessScore = Math.min(candidate.helpfulness / 50, 1); // Normalize to 0-1
      const ratingScore = candidate.rating / 5; // Normalize to 0-1
      const relevanceScore = (helpfulnessScore * 0.6) + (ratingScore * 0.4);

      // Diversity score based on sentiment variety
      const sentimentScore = this.calculateSentimentDiversity(candidate, theme);
      
      // Final combined score
      const finalScore = (relevanceScore * 0.7) + (sentimentScore * 0.3);

      return {
        ...candidate,
        relevanceScore,
        diversityScore: sentimentScore,
        finalScore
      };
    }).sort((a, b) => b.finalScore - a.finalScore); // Sort by score
  }

  private calculateSentimentDiversity(candidate: QuoteCandidate, theme: Theme): number {
    // Reward quotes from underrepresented sentiments in the theme
    const themeSentimentDistribution = this.calculateThemeSentimentDistribution(theme);
    const candidateSentiment = candidate.sentiment;
    
    const distributionRatio = themeSentimentDistribution[candidateSentiment] || 0;
    
    // Higher score for less common sentiments (promotes diversity)
    return 1 - distributionRatio; // Inverse of distribution ratio
  }

  private calculateThemeSentimentDistribution(theme: Theme): { [sentiment: string]: number } {
    const distribution = { positive: 0, negative: 0, neutral: 0 };
    const totalReviews = theme.reviews.length;
    
    theme.reviews.forEach(review => {
      const sentiment = review.sentiment || 'neutral';
      if (sentiment in distribution) {
        distribution[sentiment]++;
      }
    });

    // Normalize to ratios
    Object.keys(distribution).forEach(sentiment => {
      distribution[sentiment] = distribution[sentiment] / totalReviews;
    });

    return distribution;
  }

  private selectQuotesFallback(candidates: QuoteCandidate[]): QuoteSelectionResult['quotes'] {
    // Select top candidates by score
    const topCandidates = candidates
      .sort((a, b) => b.finalScore - a.finalScore)
      .slice(0, this.config.maxQuotesPerTheme);

    return topCandidates.map(candidate => ({
      text: candidate.text,
      theme: 'unknown', // Will be set by caller
      rating: candidate.rating,
      sentiment: candidate.sentiment,
      reviewId: candidate.reviewId,
      relevanceScore: candidate.relevanceScore
    }));
  }

  private getReviewTitle(reviewId: string, reviews: Review[]): string {
    const review = reviews.find(r => r.id === reviewId);
    return review?.title || 'Unknown Title';
  }

  private calculateSelectionMetrics(
    themes: Theme[], 
    quotes: QuoteSelectionResult['quotes'], 
    processingTime: number
  ): QuoteSelectionResult['metrics'] {
    const totalThemes = themes.length;
    const totalQuotes = quotes.length;
    const averageRelevanceScore = quotes.length > 0 
      ? quotes.reduce((sum, quote) => sum + quote.relevanceScore, 0) / quotes.length 
      : 0;

    // Calculate diversity score
    const sentiments = quotes.map(q => q.sentiment);
    const uniqueSentiments = new Set(sentiments).size;
    const diversityScore = uniqueSentiments / 3; // Normalize by max possible sentiments

    return {
      totalThemes,
      totalQuotes,
      averageRelevanceScore,
      diversityScore,
      processingTime
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => {
      const timer = setTimeout(resolve, ms);
    });
  }

  // Quality validation
  validateQuotes(quotes: QuoteSelectionResult['quotes']): {
    validQuotes: number;
    invalidQuotes: number;
    averageLength: number;
    qualityScore: number;
  } {
    const validQuotes = quotes.filter(quote => 
      quote.text.length >= 10 && 
      quote.text.length <= this.config.maxQuoteLength &&
      quote.relevanceScore >= this.config.relevanceThreshold
    ).length;

    const invalidQuotes = quotes.length - validQuotes;
    const averageLength = quotes.length > 0 
      ? quotes.reduce((sum, quote) => sum + quote.text.length, 0) / quotes.length 
      : 0;

    // Quality score based on validity and relevance
    const validityRatio = validQuotes / quotes.length;
    const avgRelevance = quotes.reduce((sum, quote) => sum + quote.relevanceScore, 0) / quotes.length;
    const qualityScore = (validityRatio * 0.6) + (avgRelevance * 0.4);

    return {
      validQuotes,
      invalidQuotes,
      averageLength,
      qualityScore
    };
  }

  getQuoteSummary(quotes: QuoteSelectionResult['quotes']): {
    totalQuotes: number;
    sentimentBreakdown: { [sentiment: string]: number };
    averageLength: number;
    topThemes: { [theme: string]: number };
  } {
    const sentimentBreakdown = { positive: 0, negative: 0, neutral: 0 };
    const topThemes: { [theme: string]: number } = {};

    quotes.forEach(quote => {
      sentimentBreakdown[quote.sentiment]++;
      topThemes[quote.theme] = (topThemes[quote.theme] || 0) + 1;
    });

    const averageLength = quotes.length > 0 
      ? quotes.reduce((sum, quote) => sum + quote.text.length, 0) / quotes.length 
      : 0;

    return {
      totalQuotes: quotes.length,
      sentimentBreakdown,
      averageLength,
      topThemes
    };
  }
}

export const quoteSelectionService = new QuoteSelectionService();
