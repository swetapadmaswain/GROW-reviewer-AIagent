import { EmailService, EmailConfig } from './EmailService';
import { EmailTemplateService } from './EmailTemplateService';
import { WeeklyPulseModel } from '../../models/WeeklyPulse';
import { logger } from '../../utils/logger';

export interface EmailAutomationConfig extends EmailConfig {
  defaultRecipient: string;
}

export class EmailAutomationService {
  private emailService: EmailService;
  private templateService: EmailTemplateService;
  private defaultRecipient: string;

  constructor(config: EmailAutomationConfig) {
    this.emailService = new EmailService(config);
    this.templateService = new EmailTemplateService();
    this.defaultRecipient = config.defaultRecipient;
  }

  /**
   * Automate the generation and drafting of the weekly pulse email
   */
  async draftWeeklyPulseEmail(weeklyPulse: WeeklyPulseModel, recipientEmail?: string) {
    const to = recipientEmail || this.defaultRecipient;
    const subject = `Weekly App Reviews Pulse Report - ${weeklyPulse.formatWeekRange()}`;
    
    logger.info('Starting weekly pulse email automation', { to, subject });

    try {
      // 1. Generate the content
      const body = this.templateService.generateWeeklyPulseEmail(weeklyPulse);

      // 2. Draft the email
      const result = await this.emailService.createEmailDraft(to, subject, body);

      if (result.success) {
        logger.info('Successfully drafted weekly pulse email', { draftId: result.draftId });
      } else {
        logger.error('Failed to draft weekly pulse email', { error: result.error });
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Error in email automation flow', { error: errorMessage });
      throw error;
    }
  }
}
