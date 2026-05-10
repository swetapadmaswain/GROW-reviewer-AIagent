import winston from 'winston';
import path from 'path';
import fs from 'fs';

export class Logger {
  private logger: winston.Logger;

  constructor(logLevel: string = 'info', logFile: string = './logs/app.log') {
    this.ensureLogDirectory(logFile);
    
    this.logger = winston.createLogger({
      level: logLevel,
      format: winston.format.combine(
        winston.format.timestamp({
          format: 'YYYY-MM-DD HH:mm:ss'
        }),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      defaultMeta: { service: 'ai-review-agent' },
      transports: [
        new winston.transports.File({ 
          filename: path.resolve(logFile),
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),
        new winston.transports.File({ 
          filename: path.resolve(logFile.replace('.log', '.error.log')), 
          level: 'error',
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),
      ],
    });

    // Add console transport for development
    if (process.env.NODE_ENV !== 'production') {
      this.logger.add(new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.simple()
        )
      }));
    }
  }

  private ensureLogDirectory(logFile: string): void {
    const dir = path.dirname(path.resolve(logFile));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  info(message: string, meta?: any): void {
    this.logger.info(message, meta);
  }

  error(message: string, error?: Error | any, meta?: any): void {
    if (error instanceof Error) {
      this.logger.error(message, { 
        error: error.message, 
        stack: error.stack,
        ...meta 
      });
    } else {
      this.logger.error(message, { error, ...meta });
    }
  }

  warn(message: string, meta?: any): void {
    this.logger.warn(message, meta);
  }

  debug(message: string, meta?: any): void {
    this.logger.debug(message, meta);
  }

  // Performance logging
  startTimer(label: string): () => void {
    const start = Date.now();
    return () => {
      const duration = Date.now() - start;
      this.debug(`Timer: ${label}`, { duration: `${duration}ms` });
    };
  }

  // MCP server logging
  logMCPRequest(server: string, method: string, params?: any): void {
    this.info(`MCP Request: ${server}.${method}`, { server, method, params });
  }

  logMCPResponse(server: string, method: string, success: boolean, data?: any, error?: string): void {
    if (success) {
      this.info(`MCP Response: ${server}.${method}`, { server, method, success, data });
    } else {
      this.error(`MCP Response: ${server}.${method}`, new Error(error), { server, method, success });
    }
  }

  // Database logging
  logDatabaseQuery(query: string, params?: any, duration?: number): void {
    this.debug('Database Query', { query, params, duration: duration ? `${duration}ms` : undefined });
  }

  logDatabaseError(query: string, error: Error | any): void {
    this.error('Database Error', error, { query });
  }

  // Review processing logging
  logReviewProcessing(reviewId: string, action: string, duration?: number): void {
    this.info(`Review Processing: ${action}`, { reviewId, action, duration: duration ? `${duration}ms` : undefined });
  }

  logReviewProcessingError(reviewId: string, action: string, error: Error | any): void {
    this.error(`Review Processing Error: ${action}`, error, { reviewId, action });
  }

  // Theme classification logging
  logThemeClassification(reviewCount: number, themeCount: number, duration: number): void {
    this.info('Theme Classification Completed', { 
      reviewCount, 
      themeCount, 
      duration: `${duration}ms` 
    });
  }

  logThemeClassificationError(reviewCount: number, error: Error | any): void {
    this.error('Theme Classification Error', error, { reviewCount });
  }

  // Document generation logging
  logDocumentGeneration(pulseId: string, documentId?: string, duration?: number): void {
    this.info('Document Generation', { 
      pulseId, 
      documentId, 
      duration: duration ? `${duration}ms` : undefined 
    });
  }

  logDocumentGenerationError(pulseId: string, error: Error | any): void {
    this.error('Document Generation Error', error, { pulseId });
  }

  // Email sending logging
  logEmailSending(pulseId: string, emailId?: string, recipients?: string[]): void {
    this.info('Email Sending', { pulseId, emailId, recipients });
  }

  logEmailSendingError(pulseId: string, error: Error | any): void {
    this.error('Email Sending Error', error, { pulseId });
  }

  // System metrics logging
  logSystemMetrics(metrics: {
    reviewIngestionRate: number;
    themeProcessingAccuracy: number;
    documentGenerationTime: number;
    emailDeliveryRate: number;
    systemUptime: number;
    errorRate: number;
  }): void {
    this.info('System Metrics', metrics);
  }
}

// Singleton instance
export const logger = new Logger(
  process.env.LOG_LEVEL || 'info',
  process.env.LOG_FILE || './logs/app.log'
);
