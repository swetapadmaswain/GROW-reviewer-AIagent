import { logger } from '../../utils/logger.js';

export interface RateLimitConfig {
  requestsPerMinute: number;
  requestsPerDay: number;
  tokensPerMinute: number;
  tokensPerDay: number;
}

export interface RateLimitStatus {
  requestsUsed: number;
  requestsRemaining: number;
  tokensUsed: number;
  tokensRemaining: number;
  resetTime: Date;
  isRateLimited: boolean;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export class RateLimiter {
  private config: RateLimitConfig;
  private usage: {
    requests: {
      minute: number[];
      day: number[];
    };
    tokens: {
      minute: number[];
      day: number[];
    };
  };
  private lastReset: {
    minute: number;
    day: number;
  };

  constructor(config: RateLimitConfig) {
    this.config = config;
    this.usage = {
      requests: { minute: [], day: [] },
      tokens: { minute: [], day: [] }
    };
    this.lastReset = {
      minute: Date.now(),
      day: Date.now()
    };
  }

  // Groq Llama-3.3-70B-versatile limits
  static readonly GROQ_LIMITS = {
    requestsPerMinute: 30,
    requestsPerDay: 1000,
    tokensPerMinute: 12000,
    tokensPerDay: 100000
  };

  static createForGroq(): RateLimiter {
    return new RateLimiter(RateLimiter.GROQ_LIMITS);
  }

  canMakeRequest(estimatedTokens: number = 0): RateLimitStatus {
    const now = Date.now();
    const currentMinute = Math.floor(now / 60000);
    const currentDay = Math.floor(now / 86400000);

    // Reset counters if needed
    this.resetCountersIfNeeded(now, currentMinute, currentDay);

    const requestsThisMinute = this.usage.requests.minute[currentMinute] || 0;
    const requestsThisDay = this.usage.requests.day[currentDay] || 0;
    const tokensThisMinute = this.usage.tokens.minute[currentMinute] || 0;
    const tokensThisDay = this.usage.tokens.day[currentDay] || 0;

    const requestsRemainingMinute = Math.max(0, this.config.requestsPerMinute - requestsThisMinute);
    const requestsRemainingDay = Math.max(0, this.config.requestsPerDay - requestsThisDay);
    const tokensRemainingMinute = Math.max(0, this.config.tokensPerMinute - tokensThisMinute);
    const tokensRemainingDay = Math.max(0, this.config.tokensPerDay - tokensThisDay);

    const canMakeRequest = 
      requestsRemainingMinute > 0 &&
      requestsRemainingDay > 0 &&
      tokensRemainingMinute >= estimatedTokens &&
      tokensRemainingDay >= estimatedTokens;

    const resetTime = new Date(Math.max(
      this.lastReset.minute + 60000, // Next minute
      this.lastReset.day + 86400000   // Next day
    ));

    return {
      requestsUsed: requestsThisDay,
      requestsRemaining: Math.min(requestsRemainingMinute, requestsRemainingDay),
      tokensUsed: tokensThisDay,
      tokensRemaining: Math.min(tokensRemainingMinute, tokensRemainingDay),
      resetTime,
      isRateLimited: !canMakeRequest
    };
  }

  recordRequest(tokenUsage: TokenUsage): void {
    const now = Date.now();
    const currentMinute = Math.floor(now / 60000);
    const currentDay = Math.floor(now / 86400000);

    // Reset counters if needed
    this.resetCountersIfNeeded(now, currentMinute, currentDay);

    // Record request
    this.usage.requests.minute[currentMinute] = (this.usage.requests.minute[currentMinute] || 0) + 1;
    this.usage.requests.day[currentDay] = (this.usage.requests.day[currentDay] || 0) + 1;

    // Record token usage
    this.usage.tokens.minute[currentMinute] = (this.usage.tokens.minute[currentMinute] || 0) + tokenUsage.totalTokens;
    this.usage.tokens.day[currentDay] = (this.usage.tokens.day[currentDay] || 0) + tokenUsage.totalTokens;

    logger.debug('Request recorded', {
      minute: currentMinute,
      day: currentDay,
      requestsMinute: this.usage.requests.minute[currentMinute],
      requestsDay: this.usage.requests.day[currentDay],
      tokensMinute: this.usage.tokens.minute[currentMinute],
      tokensDay: this.usage.tokens.day[currentDay],
      tokenUsage
    });
  }

  private resetCountersIfNeeded(now: number, currentMinute: number, currentDay: number): void {
    // Reset minute counters
    if (now - this.lastReset.minute >= 60000) {
      this.usage.requests.minute = [];
      this.usage.tokens.minute = [];
      this.lastReset.minute = now;
      logger.debug('Minute counters reset');
    }

    // Reset day counters
    if (now - this.lastReset.day >= 86400000) {
      this.usage.requests.day = [];
      this.usage.tokens.day = [];
      this.lastReset.day = now;
      logger.info('Day counters reset');
    }
  }

  getStatus(): RateLimitStatus {
    return this.canMakeRequest();
  }

  getOptimalBatchSize(averageTokensPerRequest: number): number {
    const status = this.canMakeRequest();
    const maxByTokens = Math.floor(status.tokensRemaining / averageTokensPerRequest);
    const maxByRequests = status.requestsRemaining;
    
    return Math.min(maxByTokens, maxByRequests, 20); // Cap at 20 for safety
  }

  getRecommendedDelay(): number {
    const status = this.canMakeRequest();
    
    if (status.isRateLimited) {
      // If rate limited, wait until next reset
      const waitTime = status.resetTime.getTime() - Date.now();
      return Math.max(waitTime, 1000); // At least 1 second
    }

    // If not rate limited, use conservative delay
    const requestsPerMinuteRatio = this.usage.requests.minute.slice(-5).reduce((a, b) => a + b, 0) / 5;
    
    if (requestsPerMinuteRatio > 20) {
      return 2000; // 2 seconds if high usage
    } else if (requestsPerMinuteRatio > 10) {
      return 1000; // 1 second if medium usage
    } else {
      return 500;  // 0.5 seconds if low usage
    }
  }

  async waitForAvailability(): Promise<void> {
    const status = this.canMakeRequest();
    
    if (!status.isRateLimited) {
      return; // Not rate limited, proceed immediately
    }

    const waitTime = status.resetTime.getTime() - Date.now();
    logger.warn('Rate limit reached, waiting', {
      waitTime,
      resetTime: status.resetTime,
      requestsUsed: status.requestsUsed,
      tokensUsed: status.tokensUsed
    });

    await new Promise(resolve => setTimeout(resolve, waitTime));
  }

  getDailyUsageSummary(): {
    requestsToday: number;
    tokensToday: number;
    requestsRemaining: number;
    tokensRemaining: number;
    percentageUsed: {
      requests: number;
      tokens: number;
    };
  } {
    const now = Date.now();
    const currentDay = Math.floor(now / 86400000);
    
    const requestsToday = this.usage.requests.day[currentDay] || 0;
    const tokensToday = this.usage.tokens.day[currentDay] || 0;
    
    return {
      requestsToday,
      tokensToday,
      requestsRemaining: Math.max(0, this.config.requestsPerDay - requestsToday),
      tokensRemaining: Math.max(0, this.config.tokensPerDay - tokensToday),
      percentageUsed: {
        requests: (requestsToday / this.config.requestsPerDay) * 100,
        tokens: (tokensToday / this.config.tokensPerDay) * 100
      }
    };
  }

  getOptimalProcessingStrategy(totalReviews: number, averageTokensPerReview: number): {
    batchSize: number;
    estimatedBatches: number;
    estimatedTimeMinutes: number;
    tokenEstimate: number;
    recommendations: string[];
  } {
    const status = this.canMakeRequest();
    const maxBatchSize = this.getOptimalBatchSize(averageTokensPerReview);
    
    // Calculate optimal batch size
    const optimalBatchSize = Math.min(
      maxBatchSize,
      Math.floor(status.tokensRemaining / averageTokensPerReview),
      50 // Maximum batch size for processing efficiency
    );

    const estimatedBatches = Math.ceil(totalReviews / optimalBatchSize);
    const tokenEstimate = totalReviews * averageTokensPerReview;
    const estimatedTimeMinutes = estimatedBatches * 2; // 2 minutes per batch with delays

    const recommendations = [];
    
    if (optimalBatchSize < 10) {
      recommendations.push('Consider processing in smaller batches due to rate limits');
    }
    
    if (tokenEstimate > status.tokensRemaining) {
      recommendations.push('Token usage may exceed daily limit, consider processing in multiple days');
    }

    if (estimatedBatches > 100) {
      recommendations.push('Large dataset may require multiple days to process');
    }

    return {
      batchSize: optimalBatchSize,
      estimatedBatches,
      estimatedTimeMinutes,
      tokenEstimate,
      recommendations
    };
  }

  // For monitoring and debugging
  getUsageHistory(hours: number = 24): {
    timestamps: number[];
    requests: number[];
    tokens: number[];
  } {
    const now = Date.now();
    const startHour = Math.floor(now / 3600000) - hours;
    const history = {
      timestamps: [],
      requests: [],
      tokens: []
    };

    for (let hour = startHour; hour < startHour + hours; hour++) {
      const dayIndex = Math.floor((hour * 3600000) / 86400000);
      const hourRequests = this.usage.requests.day[dayIndex] || 0;
      const hourTokens = this.usage.tokens.day[dayIndex] || 0;
      
      history.timestamps.push(hour * 3600000);
      history.requests.push(hourRequests);
      history.tokens.push(hourTokens);
    }

    return history;
  }
}

// Singleton instance for Groq
export const groqRateLimiter = RateLimiter.createForGroq();
