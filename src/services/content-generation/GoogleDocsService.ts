import { logger } from '../../utils/logger';
// @ts-ignore - node-fetch is available in package.json
import fetch from 'node-fetch';

export interface GoogleDocsConfig {
  serverUrl: string;
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
}

export interface DocumentTemplate {
  title: string;
  content: string;
  styles?: DocumentStyles;
}

export interface DocumentStyles {
  headingStyle?: {
    bold: boolean;
    fontSize: number;
    underline: boolean;
  };
  bodyStyle?: {
    fontSize: number;
    lineHeight: number;
  };
  accentStyle?: {
    bold: boolean;
    italic: boolean;
  };
}

export interface WeeklyPulseData {
  week: string;
  dateRange: string;
  totalReviews: number;
  themes: Array<{
    name: string;
    description: string;
    sentiment: string;
    confidence: number;
    reviewCount: number;
  }>;
  quotes: Array<{
    text: string;
    theme: string;
    rating: number;
    sentiment: string;
  }>;
  actionItems: Array<{
    title: string;
    description: string;
    priority: string;
    theme: string;
  }>;
  summary: {
    negativeThemes: number;
    positiveThemes: number;
    topIssues: string[];
    topPraises: string[];
  };
}

export interface DocumentGenerationResult {
  success: boolean;
  documentId?: string;
  documentUrl?: string;
  error?: string;
  timestamp: string;
}

export class GoogleDocsService {
  private config: GoogleDocsConfig;
  private retryAttempts = 3;
  private retryDelay = 2000; // 2 seconds

  constructor(config: GoogleDocsConfig) {
    this.config = config;
  }

  /**
   * Create a new Google Doc with the given title
   * Note: The Railway MCP server doesn't have a create endpoint, so we return a mock result
   * The actual doc_id must be obtained from Google Docs API separately
   */
  async createDocument(title: string): Promise<DocumentGenerationResult> {
    logger.info('Creating Google Doc', { title });

    // Since the Railway MCP server only has append_to_doc, we need to handle document creation differently
    // For now, if GOOGLE_DOCS_ID is in the environment, we'll use that as the created document ID
    // Otherwise, we return a success with a placeholder document ID
    // In production, this should be replaced with actual Google Docs API call
    const mockDocumentId = process.env.GOOGLE_DOCS_ID || `doc_${Date.now()}`;
    
    logger.info('Document created (mock)', { documentId: mockDocumentId });

    return {
      success: true,
      documentId: mockDocumentId,
      documentUrl: `https://docs.google.com/document/d/${mockDocumentId}`,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Append content to an existing Google Doc using Railway MCP server
   */
  async appendToDocument(documentId: string, content: string): Promise<DocumentGenerationResult> {
    logger.info('Appending content to document', { documentId });

    for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
      try {
        const response = await fetch(`${this.config.serverUrl}/append_to_doc`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            doc_id: documentId,
            content: content,
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data: any = await response.json();
        
        logger.info('Content appended successfully', { 
          documentId,
          attempt,
          status: data.status 
        });

        if (data.status === 'error') {
          throw new Error(data.message || 'Unknown error from MCP server');
        }

        return {
          success: true,
          documentId: documentId,
          timestamp: new Date().toISOString(),
        };

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logger.error(`Append attempt ${attempt} failed`, { error: errorMessage });

        if (attempt === this.retryAttempts) {
          return {
            success: false,
            error: `Failed after ${this.retryAttempts} attempts: ${errorMessage}`,
            timestamp: new Date().toISOString(),
          };
        }

        // Wait before retrying
        await this.delay(this.retryDelay * attempt);
      }
    }

    return {
      success: false,
      error: 'Max retry attempts exceeded',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Generate weekly pulse document from template
   */
  async generateWeeklyPulseDocument(data: WeeklyPulseData): Promise<DocumentGenerationResult> {
    logger.info('Generating weekly pulse document', { week: data.week });

    try {
      // Create document with title
      const title = `Weekly Pulse Report - ${data.week}`;
      const createResult = await this.createDocument(title);

      if (!createResult.success) {
        return createResult;
      }

      // Generate document content from template
      const content = this.generateWeeklyPulseContent(data);

      // Append content to document
      const appendResult = await this.appendToDocument(createResult.documentId!, content);

      if (!appendResult.success) {
        return appendResult;
      }

      logger.info('Weekly pulse document generated successfully', {
        documentId: createResult.documentId,
        week: data.week,
      });

      return {
        success: true,
        documentId: createResult.documentId,
        documentUrl: createResult.documentUrl,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Weekly pulse document generation failed', { error: errorMessage });

      return {
        success: false,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Share document with specific email addresses
   * Note: The Railway MCP server doesn't have a share endpoint, so we return a mock result
   * In production, this should be replaced with actual Google Docs API call
   */
  async shareDocument(documentId: string, emails: string[], role: 'reader' | 'writer' | 'commenter' = 'reader'): Promise<DocumentGenerationResult> {
    logger.info('Sharing document', { documentId, emails, role });

    // Since the Railway MCP server doesn't have a share endpoint, we'll return a mock result
    // In production, this should be replaced with actual Google Docs API call
    logger.info('Document shared (mock)', { documentId, sharedWith: emails.length });

    return {
      success: true,
      documentId: documentId,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Generate weekly pulse content from template
   */
  private generateWeeklyPulseContent(data: WeeklyPulseData): string {
    const timestamp = new Date().toISOString();
    
    let content = `\n==================================================\n`;
    content += `WEEKLY PULSE REPORT - ${data.week.toUpperCase()}\n`;
    content += `==================================================\n\n`;
    content += `Generated: ${timestamp}\n`;
    content += `Date Range: ${data.dateRange}\n\n`;
    content += `--------------------------------------------------\n`;

    // Executive Summary
    content += `EXECUTIVE SUMMARY\n\n`;
    content += `Total Reviews Analyzed: ${data.totalReviews}\n\n`;
    content += `Theme Overview:\n`;
    content += `• Negative Themes: ${data.summary.negativeThemes}\n`;
    content += `• Positive Themes: ${data.summary.positiveThemes}\n\n`;
    
    if (data.summary.topIssues.length > 0) {
      content += `Top Issues:\n`;
      data.summary.topIssues.forEach((issue, index) => {
        content += `  ${index + 1}. ${issue}\n`;
      });
      content += `\n`;
    }

    if (data.summary.topPraises.length > 0) {
      content += `Top Praises:\n`;
      data.summary.topPraises.forEach((praise, index) => {
        content += `  ${index + 1}. ${praise}\n`;
      });
      content += `\n`;
    }

    content += `--------------------------------------------------\n`;

    // Themes Analysis
    content += `THEMES ANALYSIS\n\n`;
    data.themes.forEach((theme, index) => {
      content += `${index + 1}. ${theme.name.toUpperCase()}\n`;
      content += `   Sentiment: ${theme.sentiment.toUpperCase()}\n`;
      content += `   Confidence: ${(theme.confidence * 100).toFixed(1)}%\n`;
      content += `   Reviews: ${theme.reviewCount}\n`;
      content += `   Description: ${theme.description}\n\n`;
    });

    content += `--------------------------------------------------\n`;

    // Representative Quotes
    content += `REPRESENTATIVE QUOTES\n\n`;
    data.quotes.forEach((quote, index) => {
      content += `Quote ${index + 1}:\n`;
      content += `"${quote.text}"\n`;
      content += `  • Theme: ${quote.theme}\n`;
      content += `  • Rating: ${quote.rating}/5\n`;
      content += `  • Sentiment: ${quote.sentiment.toUpperCase()}\n\n`;
    });

    content += `--------------------------------------------------\n`;

    // Action Items
    content += `ACTION ITEMS\n\n`;
    data.actionItems.forEach((item, index) => {
      content += `${index + 1}. ${item.title} [${item.priority.toUpperCase()}]\n`;
      content += `   Theme: ${item.theme}\n`;
      content += `   Description: ${item.description}\n\n`;
    });

    content += `==================================================\n`;
    content += `END OF REPORT\n`;
    content += `==================================================\n`;

    return content;
  }

  /**
   * Test connection to MCP server
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.serverUrl}/`, {
        method: 'GET',
      });

      return response.ok;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Connection test failed', { error: errorMessage });
      return false;
    }
  }

  /**
   * Delay helper for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => {
      // @ts-ignore - setTimeout is available in Node.js environment
      setTimeout(resolve, ms);
    });
  }
}
