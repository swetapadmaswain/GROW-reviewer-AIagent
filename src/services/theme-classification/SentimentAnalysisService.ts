import { Review, Theme } from '../../types/index.js';
import { groqLLMService } from './GroqLLMService.js';
import { groqRateLimiter } from './RateLimiter.js';
import { logger } from '../../utils/logger.js';

export interface SentimentAnalysisConfig {
  batchSize: number;
  confidenceThreshold: number;
  enableEmotionDetection: boolean;
  enableKeyPhraseExtraction: boolean;
}

export interface SentimentResult {
  sentiment: 'positive' | 'negative' | 'neutral';
  confidence: number;
  emotions: {
    joy: number;
    anger: number;
    fear: number;
    sadness: number;
    surprise: number;
  };
  keyPhrases: string[];
  reasoning: string;
}

export interface ThemeSentimentResult {
  themeId: string;
  overallSentiment: 'positive' | 'negative' | 'neutral';
  sentimentScore: number;
  emotionProfile: {
    dominant: string;
    scores: SentimentResult['emotions'];
  };
  keyPhrases: string[];
  reviewBreakdown: {
    positive: number;
    negative: number;
    neutral: number;
    total: number;
  };
  confidence: number;
}

export interface BatchSentimentResult {
  results: ThemeSentimentResult[];
  processingTime: number;
  tokensUsed: number;
  rateLimitStatus: any;
}

export class SentimentAnalysisService {
  private config: SentimentAnalysisConfig;
  
  constructor(config?: Partial<SentimentAnalysisConfig>) {
    this.config = {
      batchSize: 10,
      confidenceThreshold: 0.7,
      enableEmotionDetection: true,
      enableKeyPhraseExtraction: true,
      ...config
    };
  }

  async analyzeThemeSentiments(themes: Theme[]): Promise<BatchSentimentResult> {
    const startTime = Date.now();
    logger.info('Starting theme sentiment analysis', {
      totalThemes: themes.length,
      batchSize: this.config.batchSize
    });

    try {
      const results: ThemeSentimentResult[] = [];
      let totalTokensUsed = 0;

      // Process themes in batches to respect rate limits
      for (let i = 0; i < themes.length; i += this.config.batchSize) {
        const batch = themes.slice(i, i + this.config.batchSize);
        
        logger.debug(`Processing sentiment batch ${Math.floor(i / this.config.batchSize) + 1}`, {
          batchSize: batch.length,
          themeIds: batch.map(t => t.id)
        });

        // Check rate limits before processing
        await groqRateLimiter.waitForAvailability();
        const rateLimitStatus = groqRateLimiter.canMakeRequest(2000); // Estimate tokens
        
        if (!rateLimitStatus.isRateLimited) {
          const batchResults = await this.processSentimentBatch(batch);
          results.push(...batchResults);
          
          // Record token usage
          const batchTokens = 2000 * batch.length; // Rough estimate
          totalTokensUsed += batchTokens;
          groqRateLimiter.recordRequest({
            promptTokens: batchTokens / 2,
            completionTokens: batchTokens / 2,
            totalTokens: batchTokens
          });
        }

        // Add delay between batches
        if (i + this.config.batchSize < themes.length) {
          const delay = groqRateLimiter.getRecommendedDelay();
          await this.sleep(delay);
        }
      }

      const processingTime = Date.now() - startTime;
      const finalRateLimitStatus = groqRateLimiter.getStatus();

      logger.info('Theme sentiment analysis completed', {
        totalThemes: themes.length,
        processedThemes: results.length,
        processingTime,
        tokensUsed: totalTokensUsed,
        rateLimitStatus: finalRateLimitStatus
      });

      return {
        results,
        processingTime,
        tokensUsed: totalTokensUsed,
        rateLimitStatus: finalRateLimitStatus
      };

    } catch (error) {
      logger.error('Theme sentiment analysis failed', error);
      throw error;
    }
  }

  private async processSentimentBatch(themes: Theme[]): Promise<ThemeSentimentResult[]> {
    const results: ThemeSentimentResult[] = [];

    for (const theme of themes) {
      const result = await this.analyzeSingleTheme(theme);
      results.push(result);
    }

    return results;
  }

  private async analyzeSingleTheme(theme: Theme): Promise<ThemeSentimentResult> {
    // Sample reviews for analysis (limit to save tokens)
    const sampleReviews = theme.reviews.slice(0, 8);
    const reviewTexts = sampleReviews.map(review => 
      `${review.title} ${review.text}`.substring(0, 200) // Limit text length
    );

    // Combine reviews for batch analysis
    const combinedText = reviewTexts.join(' | ');

    try {
      const sentimentResult = await groqLLMService.analyzeSentiment({
        text: combinedText,
        context: {
          theme: theme.name,
          rating: this.calculateAverageRating(theme.reviews),
          source: 'mixed'
        }
      });

      // Calculate theme-level sentiment
      const themeResult = this.calculateThemeSentiment(theme, sentimentResult, sampleReviews);

      logger.debug('Theme sentiment analyzed', {
        themeId: theme.id,
        sentiment: themeResult.overallSentiment,
        confidence: themeResult.confidence,
        dominantEmotion: themeResult.emotionProfile.dominant
      });

      return themeResult;

    } catch (error) {
      logger.error('Single theme sentiment analysis failed', {
        themeId: theme.id,
        error: error instanceof Error ? error.message : String(error)
      });

      // Fallback to rule-based sentiment
      return this.calculateRuleBasedSentiment(theme);
    }
  }

  private calculateThemeSentiment(
    theme: Theme, 
    llmResult: any, 
    sampleReviews: Review[]
  ): ThemeSentimentResult {
    // Get rating-based sentiment as baseline
    const ratingSentiment = this.getRatingBasedSentiment(theme.reviews);
    
    // Combine LLM result with rating-based sentiment
    const combinedSentiment = this.combineSentiments(
      llmResult.sentiment,
      ratingSentiment,
      llmResult.confidence
    );

    // Calculate emotion profile
    const emotionProfile = this.calculateEmotionProfile(llmResult.emotions || {});

    // Extract key phrases
    const keyPhrases = this.extractKeyPhrases(llmResult.keyPhrases || [], sampleReviews);

    // Calculate review breakdown
    const reviewBreakdown = this.calculateReviewBreakdown(theme.reviews);

    return {
      themeId: theme.id,
      overallSentiment: combinedSentiment.sentiment,
      sentimentScore: combinedSentiment.confidence,
      emotionProfile,
      keyPhrases,
      reviewBreakdown,
      confidence: Math.min(llmResult.confidence || 0.5, combinedSentiment.confidence)
    };
  }

  private calculateRuleBasedSentiment(theme: Theme): ThemeSentimentResult {
    const avgRating = this.calculateAverageRating(theme.reviews);
    const sentiment = this.getRatingBasedSentiment(theme.reviews);
    
    // Simple emotion profile based on rating distribution
    const reviewBreakdown = this.calculateReviewBreakdown(theme.reviews);
    const totalReviews = theme.reviews.length;
    
    const emotionProfile = {
      dominant: sentiment,
      scores: {
        joy: reviewBreakdown.positive / totalReviews,
        anger: reviewBreakdown.negative / totalReviews * 0.7,
        fear: reviewBreakdown.negative / totalReviews * 0.2,
        sadness: reviewBreakdown.negative / totalReviews * 0.1,
        surprise: 0.1
      }
    };

    return {
      themeId: theme.id,
      overallSentiment: sentiment,
      sentimentScore: Math.abs(avgRating - 3) / 2, // Distance from neutral
      emotionProfile,
      keyPhrases: this.extractRuleBasedKeyPhrases(theme.reviews),
      reviewBreakdown,
      confidence: 0.6 // Lower confidence for rule-based
    };
  }

  private combineSentiments(
    llmSentiment: string,
    ratingSentiment: string,
    llmConfidence: number
  ): { sentiment: string; confidence: number } {
    // Weight LLM result higher if confidence is high
    const llmWeight = llmConfidence;
    const ratingWeight = 1 - llmConfidence;

    const sentimentMap = { 'positive': 1, 'negative': -1, 'neutral': 0 };
    const llmScore = sentimentMap[llmSentiment] || 0;
    const ratingScore = sentimentMap[ratingSentiment] || 0;

    const combinedScore = (llmScore * llmWeight) + (ratingScore * ratingWeight);
    
    let finalSentiment: 'positive' | 'negative' | 'neutral' = 'neutral';
    if (combinedScore > 0.3) finalSentiment = 'positive';
    else if (combinedScore < -0.3) finalSentiment = 'negative';

    return {
      sentiment: finalSentiment,
      confidence: Math.abs(combinedScore)
    };
  }

  private calculateEmotionProfile(emotions: any): ThemeSentimentResult['emotionProfile'] {
    if (!emotions || typeof emotions !== 'object') {
      return {
        dominant: 'neutral',
        scores: {
          joy: 0.2,
          anger: 0.2,
          fear: 0.2,
          sadness: 0.2,
          surprise: 0.2
        }
      };
    }

    const scores = {
      joy: emotions.joy || 0,
      anger: emotions.anger || 0,
      fear: emotions.fear || 0,
      sadness: emotions.sadness || 0,
      surprise: emotions.surprise || 0
    };

    const dominant = Object.entries(scores)
      .sort(([, a], [, b]) => b - a)[0][0];

    return { dominant, scores };
  }

  private extractKeyPhrases(llmPhrases: string[], reviews: Review[]): string[] {
    const phrases = new Set<string>();

    // Add LLM-detected phrases
    llmPhrases.forEach(phrase => phrases.add(phrase));

    // Extract common phrases from reviews
    const commonPhrases = [
      'slow performance', 'crashes frequently', 'user friendly', 'easy to use',
      'customer support', 'great features', 'bug fixes', 'needs improvement',
      'love the design', 'too expensive', 'sync issues', 'notification problems'
    ];

    const reviewText = reviews.map(r => `${r.title} ${r.text}`.toLowerCase()).join(' ');
    
    commonPhrases.forEach(phrase => {
      if (reviewText.includes(phrase)) {
        phrases.add(phrase);
      }
    });

    return Array.from(phrases).slice(0, 8); // Limit to top 8
  }

  private extractRuleBasedKeyPhrases(reviews: Review[]): string[] {
    const phrases = new Map<string, number>();
    const reviewText = reviews.map(r => `${r.title} ${r.text}`.toLowerCase()).join(' ');

    // Pattern-based phrase extraction
    const patterns = [
      { regex: /\b(slow|lag|freeze|crash|bug|error|issue|problem)\b/gi, category: 'technical_issues' },
      { regex: /\b(great|excellent|amazing|love|perfect|awesome)\b/gi, category: 'positive_feedback' },
      { regex: /\b(bad|terrible|awful|hate|worst|disappointed)\b/gi, category: 'negative_feedback' },
      { regex: /\b(interface|design|layout|navigation|menu|button)\b/gi, category: 'ui_ux' },
      { regex: /\b(feature|functionality|option|setting|tool|capability)\b/gi, category: 'features' },
      { regex: /\b(support|help|service|contact|response|ticket)\b/gi, category: 'customer_service' }
    ];

    patterns.forEach(({ regex, category }) => {
      const matches = reviewText.match(regex);
      if (matches) {
        matches.forEach(match => {
          const count = phrases.get(match) || 0;
          phrases.set(match, count + 1);
        });
      }
    });

    return Array.from(phrases.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([phrase]) => phrase);
  }

  private calculateReviewBreakdown(reviews: Review[]): ThemeSentimentResult['reviewBreakdown'] {
    const breakdown = {
      positive: 0,
      negative: 0,
      neutral: 0,
      total: reviews.length
    };

    reviews.forEach(review => {
      if (review.rating >= 4) breakdown.positive++;
      else if (review.rating <= 2) breakdown.negative++;
      else breakdown.neutral++;
    });

    return breakdown;
  }

  private calculateAverageRating(reviews: Review[]): number {
    if (reviews.length === 0) return 3; // Neutral default
    return reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  }

  private getRatingBasedSentiment(reviews: Review[]): 'positive' | 'negative' | 'neutral' {
    const avgRating = this.calculateAverageRating(reviews);
    
    if (avgRating >= 4) return 'positive';
    if (avgRating <= 2) return 'negative';
    return 'neutral';
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => {
      const timer = setTimeout(resolve, ms);
    });
  }

  // Quality metrics and validation
  validateSentimentResults(results: ThemeSentimentResult[]): {
    validResults: number;
    invalidResults: number;
    averageConfidence: number;
    qualityScore: number;
  } {
    const validResults = results.filter(result => 
      result.confidence >= this.config.confidenceThreshold
    ).length;
    const qualityScore = (averageConfidence * 0.6) + (distributionBalance * 0.4);

    return {
      validResults,
      invalidResults,
      averageConfidence,
      qualityScore
    };
  }

  getSentimentSummary(results: ThemeSentimentResult[]): {
    totalThemes: number;
    sentimentDistribution: { [key: string]: number };
    averageConfidence: number;
    dominantEmotions: { [emotion: string]: number };
    topKeyPhrases: string[];
  } {
    const totalThemes = results.length;
    const sentimentDistribution = { positive: 0, negative: 0, neutral: 0 };
    const dominantEmotions: { [emotion: string]: number } = {};
    const allKeyPhrases: string[] = [];

    results.forEach(result => {
      sentimentDistribution[result.overallSentiment]++;
      dominantEmotions[result.emotionProfile.dominant] = 
        (dominantEmotions[result.emotionProfile.dominant] || 0) + 1;
      allKeyPhrases.push(...result.keyPhrases);
    });

    const averageConfidence = results.reduce((sum, result) => sum + result.confidence, 0) / totalThemes;

    // Get top key phrases
    const phraseCounts = new Map<string, number>();
    allKeyPhrases.forEach(phrase => {
      phraseCounts.set(phrase, (phraseCounts.get(phrase) || 0) + 1);
    });

    const topKeyPhrases = Array.from(phraseCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([phrase]) => phrase);

    return {
      totalThemes,
      sentimentDistribution,
      averageConfidence,
      dominantEmotions,
      topKeyPhrases
    };
  }
}

export const sentimentAnalysisService = new SentimentAnalysisService();
