import { logger } from '../../utils/logger';
// @ts-ignore
import fetch from 'node-fetch';

export interface EmailConfig {
  serverUrl: string;
}

export interface EmailGenerationResult {
  success: boolean;
  draftId?: string;
  error?: string;
  timestamp: string;
}

export class EmailService {
  private config: EmailConfig;
  private retryAttempts = 3;
  private retryDelay = 2000;

  constructor(config: EmailConfig) {
    this.config = config;
  }

  /**
   * Create an email draft using the Railway MCP server
   */
  async createEmailDraft(to: string, subject: string, body: string): Promise<EmailGenerationResult> {
    logger.info('Creating email draft', { to, subject });

    for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
      try {
        const response = await fetch(`${this.config.serverUrl}/create_email_draft`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to,
            subject,
            body,
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data: any = await response.json();

        logger.info('Email draft created successfully', {
          to,
          attempt,
          status: data.status,
          draftId: data.draft_id,
        });

        if (data.status === 'error') {
          throw new Error(data.message || 'Unknown error from MCP server');
        }

        return {
          success: true,
          draftId: data.draft_id,
          timestamp: new Date().toISOString(),
        };

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logger.error(`Create email draft attempt ${attempt} failed`, { error: errorMessage });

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
   * Delay helper for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
