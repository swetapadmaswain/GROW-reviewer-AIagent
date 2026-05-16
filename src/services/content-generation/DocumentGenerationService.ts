import { GoogleDocsService, GoogleDocsConfig, WeeklyPulseData } from './GoogleDocsService';
import { WeeklyPulseModel } from '../../models/WeeklyPulse';
import { ThemeModel } from '../../models/Theme';
import { logger } from '../../utils/logger';

export interface DocumentGenerationOptions {
  autoShare?: boolean;
  shareEmails?: string[];
  shareRole?: 'reader' | 'writer' | 'commenter';
}

export interface DocumentGenerationResult {
  success: boolean;
  documentId?: string;
  documentUrl?: string;
  error?: string;
  timestamp: string;
}

export class DocumentGenerationService {
  private googleDocsService: GoogleDocsService;

  constructor(config: GoogleDocsConfig) {
    this.googleDocsService = new GoogleDocsService(config);
  }

  /**
   * Generate a weekly pulse document from a WeeklyPulseModel
   */
  async generateWeeklyPulseDocument(
    weeklyPulse: WeeklyPulseModel,
    options: DocumentGenerationOptions = {}
  ): Promise<DocumentGenerationResult> {
    logger.info('Generating weekly pulse document', { 
      pulseId: weeklyPulse.id,
      week: weeklyPulse.formatWeekRange() 
    });

    try {
      // Convert WeeklyPulseModel to WeeklyPulseData
      const pulseData = this.convertToPulseData(weeklyPulse);

      // Generate document using GoogleDocsService
      const result = await this.googleDocsService.generateWeeklyPulseDocument(pulseData);

      if (!result.success) {
        logger.error('Failed to generate weekly pulse document', { 
          pulseId: weeklyPulse.id,
          error: result.error 
        });
        return result;
      }

      // Update WeeklyPulseModel with document ID
      weeklyPulse.setDocumentId(result.documentId!);
      weeklyPulse.updateStatus('generated');

      // Auto-share if requested
      if (options.autoShare && options.shareEmails && options.shareEmails.length > 0) {
        const shareResult = await this.googleDocsService.shareDocument(
          result.documentId!,
          options.shareEmails,
          options.shareRole || 'reader'
        );

        if (!shareResult.success) {
          logger.warn('Failed to share document', { 
            documentId: result.documentId,
            error: shareResult.error 
          });
        }
      }

      logger.info('Weekly pulse document generated successfully', { 
        pulseId: weeklyPulse.id,
        documentId: result.documentId 
      });

      return result;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Error generating weekly pulse document', { 
        pulseId: weeklyPulse.id,
        error: errorMessage 
      });

      return {
        success: false,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Generate a custom document with provided content
   */
  async generateCustomDocument(
    title: string,
    content: string,
    options: DocumentGenerationOptions = {}
  ): Promise<DocumentGenerationResult> {
    logger.info('Generating custom document', { title });

    try {
      // Create document
      const createResult = await this.googleDocsService.createDocument(title);

      if (!createResult.success) {
        return createResult;
      }

      // Append content
      const appendResult = await this.googleDocsService.appendToDocument(
        createResult.documentId!,
        content
      );

      if (!appendResult.success) {
        return appendResult;
      }

      // Auto-share if requested
      if (options.autoShare && options.shareEmails && options.shareEmails.length > 0) {
        const shareResult = await this.googleDocsService.shareDocument(
          createResult.documentId!,
          options.shareEmails,
          options.shareRole || 'reader'
        );

        if (!shareResult.success) {
          logger.warn('Failed to share document', { 
            documentId: createResult.documentId,
            error: shareResult.error 
          });
        }
      }

      logger.info('Custom document generated successfully', { 
        documentId: createResult.documentId 
      });

      return createResult;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Error generating custom document', { error: errorMessage });

      return {
        success: false,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Append content to an existing document
   */
  async appendToDocument(
    documentId: string,
    content: string
  ): Promise<DocumentGenerationResult> {
    logger.info('Appending content to document', { documentId });

    return await this.googleDocsService.appendToDocument(documentId, content);
  }

  /**
   * Share an existing document
   */
  async shareDocument(
    documentId: string,
    emails: string[],
    role: 'reader' | 'writer' | 'commenter' = 'reader'
  ): Promise<DocumentGenerationResult> {
    logger.info('Sharing document', { documentId, emails, role });

    return await this.googleDocsService.shareDocument(documentId, emails, role);
  }

  /**
   * Test connection to the MCP server
   */
  async testConnection(): Promise<boolean> {
    return await this.googleDocsService.testConnection();
  }

  /**
   * Convert WeeklyPulseModel to WeeklyPulseData
   */
  private convertToPulseData(weeklyPulse: WeeklyPulseModel): WeeklyPulseData {
    const themes = weeklyPulse.topThemes.map(theme => ({
      name: theme.name,
      description: theme.description,
      sentiment: theme.sentiment,
      confidence: 0.8, // Default confidence since ThemeModel doesn't have this property
      reviewCount: theme.getReviewCount(),
    }));

    const quotes = weeklyPulse.userQuotes.map((quote, index) => ({
      text: quote,
      theme: weeklyPulse.topThemes[index % weeklyPulse.topThemes.length]?.name || 'General',
      rating: 4,
      sentiment: weeklyPulse.topThemes[index % weeklyPulse.topThemes.length]?.sentiment || 'neutral',
    }));

    const actionItems = weeklyPulse.actionItems.map(item => ({
      title: item.description.split(':')[0] || 'Action Item',
      description: item.description,
      priority: item.priority,
      theme: weeklyPulse.topThemes.find(t => t.id === item.themeId)?.name || 'General',
    }));

    // Calculate summary statistics
    const negativeThemes = themes.filter(t => t.sentiment === 'negative').length;
    const positiveThemes = themes.filter(t => t.sentiment === 'positive').length;
    const topIssues = themes
      .filter(t => t.sentiment === 'negative')
      .slice(0, 3)
      .map(t => t.name);
    const topPraises = themes
      .filter(t => t.sentiment === 'positive')
      .slice(0, 3)
      .map(t => t.name);

    return {
      week: weeklyPulse.formatWeekRange(),
      dateRange: weeklyPulse.formatWeekRange(),
      totalReviews: themes.reduce((sum, t) => sum + t.reviewCount, 0),
      themes,
      quotes,
      actionItems,
      summary: {
        negativeThemes,
        positiveThemes,
        topIssues,
        topPraises,
      },
    };
  }
}
