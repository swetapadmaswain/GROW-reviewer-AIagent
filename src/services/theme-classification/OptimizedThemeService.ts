import { GroqLLMService, ThemeClassificationRequest, SentimentAnalysisRequest, QuoteSelectionRequest, ActionItemGenerationRequest } from './GroqLLMService.js';
import { groqRateLimiter } from './RateLimiter.js';
import { Review, Theme, ActionItem } from '../../types/index.js';
import { logger } from '../../utils/logger.js';

export interface ProcessingStrategy {
  batchSize: number;
  delayBetweenBatches: number;
  maxProcessingTime: number;
  cacheResults: boolean;
}

export interface ProcessingProgress {
  totalReviews: number;
  processedBatches: number;
  currentBatch: number;
  estimatedTimeRemaining: number;
  rateLimitStatus: {
    requestsRemaining: number;
    tokensRemaining: number;
    isRateLimited: boolean;
  };
}

export interface WeeklyPulseResult {
  themes: Theme[];
  quotes: Array<{
    text: string;
    theme: string;
    rating: number;
    sentiment: string;
  }>;
  actionItems: ActionItem[];
  summary: {
    totalReviews: number;
    themesFound: number;
    processingTime: number;
    tokensUsed: number;
  };
}

export class OptimizedThemeService {
  private groqService: GroqLLMService;
  private rateLimiter = groqRateLimiter;
  private cache = new Map<string, any>();
  
  // Optimized strategy for 1000 reviews within Groq limits
  private readonly strategy: ProcessingStrategy = {
    batchSize: 15,           // 15 reviews per batch
    delayBetweenBatches: 2000, // 2 seconds between batches
    maxProcessingTime: 3600000, // 60 minutes max
    cacheResults: true
  };

  constructor() {
    this.groqService = new GroqLLMService();
  }

  async processReviewsForWeeklyPulse(reviews: Review[]): Promise<WeeklyPulseResult> {
    const startTime = Date.now();
    logger.info('Starting optimized weekly pulse processing', {
      totalReviews: reviews.length,
      batchSize: this.strategy.batchSize,
      estimatedBatches: Math.ceil(reviews.length / this.strategy.batchSize)
    });

    const progress: ProcessingProgress = {
      totalReviews: reviews.length,
      processedBatches: 0,
      currentBatch: 0,
      estimatedTimeRemaining: 0,
      rateLimitStatus: this.rateLimiter.getStatus()
    };

    try {
      // Step 1: Theme Classification (with rate limiting)
      logger.info('Step 1: Theme classification with rate limiting');
      const themes = await this.classifyThemesWithRateLimit(reviews, progress);
      
      // Step 2: Sentiment Analysis (batched by theme)
      logger.info('Step 2: Sentiment analysis');
      const themesWithSentiment = await this.analyzeSentimentBatched(themes, progress);
      
      // Step 3: Quote Selection (optimized)
      logger.info('Step 3: Quote selection');
      const quotes = await this.selectQuotesOptimized(themesWithSentiment, progress);
      
      // Step 4: Action Item Generation (focused on negative themes)
      logger.info('Step 4: Action item generation');
      const actionItems = await this.generateActionItemsOptimized(themesWithSentiment, progress);

      const processingTime = Date.now() - startTime;
      const dailyUsage = this.rateLimiter.getDailyUsageSummary();

      const result: WeeklyPulseResult = {
        themes: themesWithSentiment,
        quotes,
        actionItems,
        summary: {
          totalReviews: reviews.length,
          themesFound: themesWithSentiment.length,
          processingTime,
          tokensUsed: dailyUsage.tokensUsed,
        }
      };

      logger.info('Weekly pulse processing completed', {
        processingTime,
        themesFound: themesWithSentiment.length,
        quotesGenerated: quotes.length,
        actionItemsGenerated: actionItems.length,
        dailyUsage
      });

      return result;

    } catch (error) {
      logger.error('Weekly pulse processing failed', error);
      throw error;
    }
  }

  private async classifyThemesWithRateLimit(reviews: Review[], progress: ProcessingProgress): Promise<Theme[]> {
    const themes: Theme[] = [];
    const batches = this.createBatches(reviews, this.strategy.batchSize);
    
    logger.info(`Processing ${batches.length} batches for theme classification`);

    for (let i = 0; i < batches.length; i++) {
      progress.currentBatch = i + 1;
      progress.processedBatches = i;
      
      // Check rate limits before processing
      await this.rateLimiter.waitForAvailability();
      const status = this.rateLimiter.getStatus();
      progress.rateLimitStatus = status;

      if (status.isRateLimited) {
        logger.warn('Rate limit reached during theme classification', {
          batch: i + 1,
          requestsRemaining: status.requestsRemaining,
          tokensRemaining: status.tokensRemaining,
          resetTime: status.resetTime
        });
        
        // Wait for rate limit reset
        await this.rateLimiter.waitForAvailability();
      }

      const batch = batches[i];
      const estimatedTokens = this.estimateTokensForClassification(batch);
      
      // Check if we can make this request
      const canProceed = this.rateLimiter.canMakeRequest(estimatedTokens);
      if (!canProceed.isRateLimited) {
        // Process batch
        const classificationResult = await this.groqService.classifyThemes({
          reviews: batch,
          maxThemes: 5,
          existingThemes: themes.map(t => t.name)
        });

        // Record usage
        this.rateLimiter.recordRequest({
          promptTokens: estimatedTokens / 2,
          completionTokens: estimatedTokens / 2,
          totalTokens: estimatedTokens
        });

        // Convert to Theme objects
        classificationResult.themes.forEach(theme => {
          const themeReviews = reviews.filter(r => theme.reviewIds.includes(r.id));
          themes.push({
            id: theme.name.toLowerCase().replace(/\s+/g, '-'),
            name: theme.name,
            description: theme.description,
            reviews: themeReviews,
            sentiment: theme.sentiment,
            priority: this.calculateThemePriority(themeReviews, theme.sentiment),
            createdAt: new Date(),
            updatedAt: new Date()
          });
        });

        logger.debug(`Batch ${i + 1}/${batches.length} completed`, {
          themesFound: classificationResult.themes.length,
          confidence: classificationResult.themes.map(t => t.confidence)
        });
      }

      // Add delay between batches to respect rate limits
      if (i < batches.length - 1) {
        const delay = this.rateLimiter.getRecommendedDelay();
        progress.estimatedTimeRemaining = (batches.length - i - 1) * (this.strategy.delayBetweenBatches + delay);
        await this.sleep(delay);
      }
    }

    return themes;
  }

  private async analyzeSentimentBatched(themes: Theme[], progress: ProcessingProgress): Promise<Theme[]> {
    // Group reviews by theme for batch processing
    const themesWithSentiment: Theme[] = [];

    for (const theme of themes) {
      // Check cache first
      const cacheKey = `sentiment_${theme.id}`;
      if (this.strategy.cacheResults && this.cache.has(cacheKey)) {
        const cached = this.cache.get(cacheKey);
        themesWithSentiment.push({
          ...theme,
          sentiment: cached.sentiment,
          sentimentScore: cached.confidence
        });
        continue;
      }

      // Sample reviews for sentiment analysis (max 10 per theme to save tokens)
      const sampleReviews = theme.reviews.slice(0, 10);
      const batchedReviews = this.createBatches(sampleReviews, 5);

      let sentimentScores: number[] = [];
      
      for (const batch of batchedReviews) {
        await this.rateLimiter.waitForAvailability();
        
        const estimatedTokens = this.estimateTokensForSentiment(batch);
        const canProceed = this.rateLimiter.canMakeRequest(estimatedTokens);
        
        if (!canProceed.isRateLimited) {
          const sentimentPromises = batch.map(review => 
            this.groqService.analyzeSentiment({
              text: `${review.title} ${review.text}`,
              context: {
                rating: review.rating,
                theme: theme.name,
                source: review.source
              }
            })
          );

          const results = await Promise.all(sentimentPromises);
          sentimentScores.push(...results.map(r => r.confidence));

          // Record usage for each request
          results.forEach(result => {
            this.rateLimiter.recordRequest({
              promptTokens: 100,
              completionTokens: 150,
              totalTokens: 250
            });
          });
        }

        // Small delay between sentiment analysis calls
        await this.sleep(1000);
      }

      // Calculate overall sentiment
      const avgSentiment = sentimentScores.reduce((a, b) => a + b, 0) / sentimentScores.length;
      const dominantSentiment = this.determineSentiment(theme.reviews);

      const themeWithSentiment = {
        ...theme,
        sentiment: dominantSentiment,
        sentimentScore: avgSentiment
      };

      themesWithSentiment.push(themeWithSentiment);

      // Cache result
      if (this.strategy.cacheResults) {
        this.cache.set(cacheKey, {
          sentiment: dominantSentiment,
          confidence: avgSentiment
        });
      }
    }

    return themesWithSentiment;
  }

  private async selectQuotesOptimized(themes: Theme[], progress: ProcessingProgress): Promise<Array<{
    text: string;
    theme: string;
    rating: number;
    sentiment: string;
  }>> {
    const allQuotes: Array<{
      text: string;
      theme: string;
      rating: number;
      sentiment: string;
    }> = [];

    // Select top 3 themes for quotes (to save tokens)
    const topThemes = themes
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 3);

    for (const theme of topThemes) {
      await this.rateLimiter.waitForAvailability();
      
      // Select best reviews for quotes (high helpfulness, diverse ratings)
      const bestReviews = theme.reviews
        .sort((a, b) => (b.helpfulness || 0) - (a.helpfulness || 0))
        .slice(0, 8);

      const canProceed = this.rateLimiter.canMakeRequest(800); // Estimate for quote selection
      if (!canProceed.isRateLimited) {
        const quoteResult = await this.groqService.selectQuotes({
          theme: theme.name,
          reviews: bestReviews,
          maxQuotes: 2, // Reduced to save tokens
          maxLength: 40  // Reduced to save tokens
        });

        quoteResult.quotes.forEach(quote => {
          allQuotes.push({
            text: quote.text,
            theme: theme.name,
            rating: quote.rating,
            sentiment: theme.sentiment
          });
        });

        // Record usage
        this.rateLimiter.recordRequest({
          promptTokens: 600,
          completionTokens: 200,
          totalTokens: 800
        });
      }

      await this.sleep(1500);
    }

    return allQuotes;
  }

  private async generateActionItemsOptimized(themes: Theme[], progress: ProcessingProgress): Promise<ActionItem[]> {
    // Focus on negative themes for action items
    const negativeThemes = themes.filter(theme => theme.sentiment === 'negative');
    
    if (negativeThemes.length === 0) {
      logger.info('No negative themes found, skipping action item generation');
      return [];
    }

    await this.rateLimiter.waitForAvailability();
    
    const canProceed = this.rateLimiter.canMakeRequest(1200); // Estimate for action generation
    let actionItems: ActionItem[] = [];

    if (!canProceed.isRateLimited) {
      const actionResult = await this.groqService.generateActionItems({
        themes: negativeThemes.map(theme => ({
          name: theme.name,
          description: theme.description,
          sentiment: theme.sentiment,
          reviewCount: theme.reviews.length,
          negativeSentimentRatio: 0.8 // Assume high negative ratio
        })),
        maxActionItems: 3 // Reduced to save tokens
      });

      actionItems = actionResult.actionItems.map((item, index) => ({
        id: `action_${index + 1}`,
        title: item.title,
        description: item.description,
        priority: item.priority,
        status: 'pending',
        theme: item.theme,
        estimatedImpact: item.priority === 'high' ? 'high' : 'medium',
        createdAt: new Date(),
        updatedAt: new Date()
      }));

      // Record usage
      this.rateLimiter.recordRequest({
        promptTokens: 800,
        completionTokens: 400,
        totalTokens: 1200
      });

      logger.info('Action items generated', {
        totalThemes: negativeThemes.length,
        actionItemsGenerated: actionItems.length,
        highPriorityItems: actionItems.filter(item => item.priority === 'high').length
      });
    }

    return actionItems;
  }

  // Helper methods
  private createBatches<T>(items: T[], batchSize: number): T[][] {
    const batches: T[][] = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  private estimateTokensForClassification(reviews: Review[]): number {
    // Rough estimation: ~200 tokens per review for classification
    return reviews.length * 200;
  }

  private estimateTokensForSentiment(reviews: Review[]): number {
    // Rough estimation: ~250 tokens per review for sentiment analysis
    return reviews.length * 250;
  }

  private calculateThemePriority(reviews: Review[], sentiment: string): number {
    const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
    const reviewCount = reviews.length;
    const helpfulness = reviews.reduce((sum, r) => sum + (r.helpfulness || 0), 0) / reviews.length;
    
    // Higher priority for negative themes with more reviews
    let priority = (reviewCount * 0.3) + (avgRating * 0.2) + (helpfulness * 0.1);
    
    if (sentiment === 'negative') {
      priority *= 1.5; // Boost negative themes
    }
    
    return Math.min(priority, 100);
  }

  private determineSentiment(reviews: Review[]): 'positive' | 'negative' | 'neutral' {
    const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
    
    if (avgRating >= 4) return 'positive';
    if (avgRating <= 2) return 'negative';
    return 'neutral';
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Monitoring and status methods
  getProcessingStatus(reviews: Review[]): {
    estimatedTime: number;
    recommendedBatchSize: number;
    rateLimitStatus: any;
  } {
    const strategy = this.rateLimiter.getOptimalProcessingStrategy(
      reviews.length, 
      300 // Average tokens per review
    );

    return {
      estimatedTime: strategy.estimatedTimeMinutes,
      recommendedBatchSize: strategy.batchSize,
      rateLimitStatus: this.rateLimiter.getStatus()
    };
  }

  async testOptimizedProcessing(reviews: Review[]): Promise<void> {
    logger.info('Testing optimized processing with rate limiting');
    
    const status = this.getProcessingStatus(reviews);
    logger.info('Processing strategy', status);

    // Test with a small sample first
    const sampleReviews = reviews.slice(0, 30);
    
    try {
      const result = await this.processReviewsForWeeklyPulse(sampleReviews);
      
      logger.info('Test completed successfully', {
        sampleSize: sampleReviews.length,
        themesFound: result.themes.length,
        quotesGenerated: result.quotes.length,
        actionItemsGenerated: result.actionItems.length,
        processingTime: result.summary.processingTime
      });

    } catch (error) {
      logger.error('Test failed', error);
      throw error;
    }
  }
}

export const optimizedThemeService = new OptimizedThemeService();
