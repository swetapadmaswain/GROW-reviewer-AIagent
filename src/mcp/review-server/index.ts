import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { ReviewFetchService } from '../../services/review-fetching/ReviewFetchService.js';
import { logger } from '../../utils/logger.js';
import { dataValidator } from '../../utils/data-validator.js';
import { ReviewFetchOptions } from '../../types/index.js';

export class ReviewDataMCPServer {
  private server: Server;
  private reviewFetchService: ReviewFetchService;

  constructor() {
    this.server = new Server(
      {
        name: 'review-data-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.reviewFetchService = new ReviewFetchService();
    this.setupToolHandlers();
  }

  private setupToolHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'get_reviews',
            description: 'Fetch reviews from app stores with specified criteria',
            inputSchema: {
              type: 'object',
              properties: {
                startDate: {
                  type: 'string',
                  description: 'Start date in ISO format (YYYY-MM-DD)',
                },
                endDate: {
                  type: 'string',
                  description: 'End date in ISO format (YYYY-MM-DD)',
                },
                source: {
                  type: 'string',
                  enum: ['app_store', 'play_store', 'both'],
                  description: 'Source of reviews to fetch',
                  default: 'both',
                },
                minRating: {
                  type: 'number',
                  minimum: 1,
                  maximum: 5,
                  description: 'Minimum rating filter (optional)',
                },
                maxRating: {
                  type: 'number',
                  minimum: 1,
                  maximum: 5,
                  description: 'Maximum rating filter (optional)',
                },
                limit: {
                  type: 'number',
                  minimum: 1,
                  maximum: 10000,
                  description: 'Maximum number of reviews to fetch (optional)',
                },
              },
              required: ['startDate', 'endDate'],
            },
          },
          {
            name: 'filter_reviews',
            description: 'Filter existing reviews based on criteria',
            inputSchema: {
              type: 'object',
              properties: {
                reviews: {
                  type: 'array',
                  description: 'Array of reviews to filter',
                },
                criteria: {
                  type: 'object',
                  properties: {
                    minRating: { type: 'number', minimum: 1, maximum: 5 },
                    maxRating: { type: 'number', minimum: 1, maximum: 5 },
                    source: { type: 'string', enum: ['app_store', 'play_store'] },
                    processed: { type: 'boolean' },
                    dateRange: {
                      type: 'object',
                      properties: {
                        start: { type: 'string' },
                        end: { type: 'string' },
                      },
                    },
                  },
                },
              },
              required: ['reviews', 'criteria'],
            },
          },
          {
            name: 'validate_data_quality',
            description: 'Validate the quality of review data',
            inputSchema: {
              type: 'object',
              properties: {
                reviews: {
                  type: 'array',
                  description: 'Array of reviews to validate',
                },
              },
              required: ['reviews'],
            },
          },
          {
            name: 'get_review_statistics',
            description: 'Get statistics about review data',
            inputSchema: {
              type: 'object',
              properties: {
                reviews: {
                  type: 'array',
                  description: 'Array of reviews to analyze (optional, uses all if not provided)',
                },
              },
            },
          },
        ],
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        logger.logMCPRequest('review-data', name, args);

        switch (name) {
          case 'get_reviews':
            return await this.handleGetReviews(args);
          case 'filter_reviews':
            return await this.handleFilterReviews(args);
          case 'validate_data_quality':
            return await this.handleValidateDataQuality(args);
          case 'get_review_statistics':
            return await this.handleGetReviewStatistics(args);
          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        logger.logMCPResponse('review-data', name, false, undefined, error.message);
        throw error;
      }
    });
  }

  private async handleGetReviews(args: any): Promise<any> {
    const validation = dataValidator.validateReviewFetchOptions(args);
    if (!validation.isValid) {
      throw new McpError(
        ErrorCode.InvalidParams,
        `Invalid fetch options: ${validation.errors.join(', ')}`
      );
    }

    const options = validation.sanitized!;
    const reviews = await this.reviewFetchService.fetchReviews(options);

    logger.logMCPResponse('review-data', 'get_reviews', true, { 
      reviewCount: reviews.length 
    });

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: reviews,
            count: reviews.length,
            fetchedAt: new Date().toISOString(),
          }, null, 2),
        },
      ],
    };
  }

  private async handleFilterReviews(args: any): Promise<any> {
    const { reviews, criteria } = args;

    if (!Array.isArray(reviews)) {
      throw new McpError(
        ErrorCode.InvalidParams,
        'Reviews must be an array'
      );
    }

    const filteredReviews = this.reviewFetchService.filterReviews(reviews, criteria);

    logger.logMCPResponse('review-data', 'filter_reviews', true, { 
      originalCount: reviews.length,
      filteredCount: filteredReviews.length 
    });

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: filteredReviews,
            originalCount: reviews.length,
            filteredCount: filteredReviews.length,
            criteria,
          }, null, 2),
        },
      ],
    };
  }

  private async handleValidateDataQuality(args: any): Promise<any> {
    const { reviews } = args;

    if (!Array.isArray(reviews)) {
      throw new McpError(
        ErrorCode.InvalidParams,
        'Reviews must be an array'
      );
    }

    const validation = dataValidator.validateReviewsBatch(reviews);
    const qualityScore = (validation.valid.length / reviews.length) * 100;

    logger.logMCPResponse('review-data', 'validate_data_quality', true, { 
      totalReviews: reviews.length,
      validReviews: validation.valid.length,
      qualityScore: qualityScore.toFixed(2)
    });

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: {
              totalReviews: reviews.length,
              validReviews: validation.valid.length,
              invalidReviews: validation.invalid.length,
              qualityScore: Math.round(qualityScore),
              invalidItems: validation.invalid,
            },
          }, null, 2),
        },
      ],
    };
  }

  private async handleGetReviewStatistics(args: any): Promise<any> {
    const { reviews } = args;

    let reviewsToAnalyze = reviews;
    if (!reviewsToAnalyze) {
      // If no reviews provided, get all reviews from database
      reviewsToAnalyze = await this.reviewFetchService.getAllReviews();
    }

    if (!Array.isArray(reviewsToAnalyze)) {
      throw new McpError(
        ErrorCode.InvalidParams,
        'Reviews must be an array'
      );
    }

    const stats = this.calculateStatistics(reviewsToAnalyze);

    logger.logMCPResponse('review-data', 'get_review_statistics', true, stats);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: stats,
          }, null, 2),
        },
      ],
    };
  }

  private calculateStatistics(reviews: any[]): any {
    const totalReviews = reviews.length;
    const appStoreReviews = reviews.filter(r => r.source === 'app_store').length;
    const playStoreReviews = reviews.filter(r => r.source === 'play_store').length;
    
    const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let totalRating = 0;
    
    reviews.forEach(review => {
      ratingDistribution[review.rating]++;
      totalRating += review.rating;
    });

    const averageRating = totalReviews > 0 ? totalRating / totalReviews : 0;

    // Date range
    const dates = reviews.map(r => new Date(r.date)).sort((a, b) => a.getTime() - b.getTime());
    const dateRange = dates.length > 0 ? {
      earliest: dates[0].toISOString(),
      latest: dates[dates.length - 1].toISOString(),
    } : null;

    // Processed vs unprocessed
    const processed = reviews.filter(r => r.processed).length;
    const unprocessed = totalReviews - processed;

    return {
      totalReviews,
      averageRating: Math.round(averageRating * 100) / 100,
      ratingDistribution,
      sourceDistribution: {
        appStore: appStoreReviews,
        playStore: playStoreReviews,
      },
      processingStatus: {
        processed,
        unprocessed,
        processedPercentage: totalReviews > 0 ? Math.round((processed / totalReviews) * 100) : 0,
      },
      dateRange,
      generatedAt: new Date().toISOString(),
    };
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    logger.info('Review Data MCP Server started');
  }
}

// Start the server if this file is run directly
if (require.main === module) {
  const server = new ReviewDataMCPServer();
  server.run().catch((error) => {
    logger.error('Failed to start Review Data MCP Server', error);
    process.exit(1);
  });
}
