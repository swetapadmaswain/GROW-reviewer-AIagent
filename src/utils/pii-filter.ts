import { PIIResult, PIIType } from '../types/index';
import { logger } from './logger';

export class PIIFilter {
  private readonly emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
  private readonly phoneRegex = /\b(?:\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b/g;
  private readonly usernameRegex = /\b@[A-Za-z0-9_]+\b/g;
  private readonly idRegex = /\b[A-Za-z0-9]{8,}-[A-Za-z0-9]{4,}-[A-Za-z0-9]{4,}-[A-Za-z0-9]{4,}-[A-Za-z0-9]{12,}\b/g;
  
  // Common name patterns (simplified)
  private readonly namePatterns = [
    /\b[A-Z][a-z]+ [A-Z][a-z]+\b/g, // First Last
    /\b[A-Z][a-z]+, [A-Z][a-z]+\b/g, // Last, First
  ];

  // Address patterns (simplified)
  private readonly addressPatterns = [
    /\b\d+\s+[A-Za-z0-9\s]+\b/g, // Basic address
  ];

  filterPII(text: string): PIIResult {
    const detectedPII: PIIType[] = [];
    let cleanedText = text;
    let overallConfidence = 0;

    // Check for emails
    const emailMatches = text.match(this.emailRegex);
    if (emailMatches) {
      emailMatches.forEach(match => {
        const index = text.indexOf(match);
        detectedPII.push({
          type: 'email',
          value: match,
          position: { start: index, end: index + match.length },
          confidence: 0.95
        });
      });
      cleanedText = cleanedText.replace(this.emailRegex, '[EMAIL_REDACTED]');
    }

    // Check for phone numbers
    const phoneMatches = text.match(this.phoneRegex);
    if (phoneMatches) {
      phoneMatches.forEach(match => {
        const index = text.indexOf(match);
        detectedPII.push({
          type: 'phone',
          value: match,
          position: { start: index, end: index + match.length },
          confidence: 0.90
        });
      });
      cleanedText = cleanedText.replace(this.phoneRegex, '[PHONE_REDACTED]');
    }

    // Check for usernames
    const usernameMatches = text.match(this.usernameRegex);
    if (usernameMatches) {
      usernameMatches.forEach(match => {
        const index = text.indexOf(match);
        detectedPII.push({
          type: 'username',
          value: match,
          position: { start: index, end: index + match.length },
          confidence: 0.85
        });
      });
      cleanedText = cleanedText.replace(this.usernameRegex, '[USERNAME_REDACTED]');
    }

    // Check for IDs
    const idMatches = text.match(this.idRegex);
    if (idMatches) {
      idMatches.forEach(match => {
        const index = text.indexOf(match);
        detectedPII.push({
          type: 'id',
          value: match,
          position: { start: index, end: index + match.length },
          confidence: 0.80
        });
      });
      cleanedText = cleanedText.replace(this.idRegex, '[ID_REDACTED]');
    }

    // Check for names (lower confidence)
    this.namePatterns.forEach(pattern => {
      const nameMatches = text.match(pattern);
      if (nameMatches) {
        nameMatches.forEach(match => {
          const index = text.indexOf(match);
          detectedPII.push({
            type: 'name',
            value: match,
            position: { start: index, end: index + match.length },
            confidence: 0.60
          });
        });
        cleanedText = cleanedText.replace(pattern, '[NAME_REDACTED]');
      }
    });

    // Check for addresses (lower confidence)
    this.addressPatterns.forEach(pattern => {
      const addressMatches = text.match(pattern);
      if (addressMatches) {
        addressMatches.forEach(match => {
          const index = text.indexOf(match);
          detectedPII.push({
            type: 'address',
            value: match,
            position: { start: index, end: index + match.length },
            confidence: 0.50
          });
        });
        cleanedText = cleanedText.replace(pattern, '[ADDRESS_REDACTED]');
      }
    });

    // Calculate overall confidence
    if (detectedPII.length > 0) {
      overallConfidence = detectedPII.reduce((sum, pii) => sum + pii.confidence, 0) / detectedPII.length;
    }

    logger.debug('PII Filtering Completed', {
      originalLength: text.length,
      cleanedLength: cleanedText.length,
      piiDetected: detectedPII.length,
      overallConfidence: overallConfidence.toFixed(2)
    });

    return {
      originalText: text,
      cleanedText,
      detectedPII,
      confidence: overallConfidence
    };
  }

  // Advanced PII detection using context
  filterPIIWithContext(text: string, context: {
    isReview?: boolean;
    source?: 'app_store' | 'play_store';
  } = {}): PIIResult {
    let result = this.filterPII(text);

    // Additional context-specific filtering
    if (context.isReview) {
      // Remove app-specific identifiers that might look like PII
      result.cleanedText = result.cleanedText.replace(/\bapp[_-]?id[_-]?\w+\b/gi, '[APP_ID]');
      result.cleanedText = result.cleanedText.replace(/\bdevice[_-]?id[_-]?\w+\b/gi, '[DEVICE_ID]');
    }

    // Source-specific filtering
    if (context.source === 'app_store') {
      result.cleanedText = result.cleanedText.replace(/\bApple\s+ID\b/gi, '[APPLE_ID]');
    } else if (context.source === 'play_store') {
      result.cleanedText = result.cleanedText.replace(/\bGoogle\s+Account\b/gi, '[GOOGLE_ACCOUNT]');
    }

    return result;
  }

  // Validate PII filtering quality
  validateFiltering(originalText: string, filteredText: string): {
    isValid: boolean;
    issues: string[];
    score: number;
  } {
    const issues: string[] = [];
    let score = 100;

    // Check if obvious PII patterns remain
    if (this.emailRegex.test(filteredText)) {
      issues.push('Email addresses still present');
      score -= 30;
    }

    if (this.phoneRegex.test(filteredText)) {
      issues.push('Phone numbers still present');
      score -= 25;
    }

    if (this.usernameRegex.test(filteredText)) {
      issues.push('Usernames still present');
      score -= 20;
    }

    // Check if text is completely redacted (over-filtering)
    if (filteredText.includes('[REDACTED') && filteredText.split(/\s+/).length < 3) {
      issues.push('Text may be over-filtered');
      score -= 15;
    }

    // Check if meaningful content remains
    const meaningfulWords = filteredText.split(/\s+/).filter(word => 
      word.length > 3 && !word.includes('[REDACTED')
    );
    
    if (meaningfulWords.length < 5) {
      issues.push('Very little meaningful content remains');
      score -= 10;
    }

    return {
      isValid: issues.length === 0,
      issues,
      score: Math.max(0, score)
    };
  }

  // Batch processing for multiple texts
  filterPIIBatch(texts: string[], context?: {
    isReview?: boolean;
    source?: 'app_store' | 'play_store';
  }): PIIResult[] {
    const results: PIIResult[] = [];
    
    texts.forEach((text, index) => {
      try {
        const result = this.filterPIIWithContext(text, context);
        results.push(result);
        
        logger.debug('PII Batch Processing', {
          index,
          piiDetected: result.detectedPII.length,
          confidence: result.confidence.toFixed(2)
        });
      } catch (error) {
        logger.error('PII Batch Processing Error', error, { index });
        // Return original text if filtering fails
        results.push({
          originalText: text,
          cleanedText: text,
          detectedPII: [],
          confidence: 0
        });
      }
    });

    return results;
  }

  // Get PII statistics
  getPIIStatistics(results: PIIResult[]): {
    totalTexts: number;
    textsWithPII: number;
    totalPIIDetected: number;
    averageConfidence: number;
    piiTypeDistribution: Record<string, number>;
  } {
    const totalTexts = results.length;
    const textsWithPII = results.filter(result => result.detectedPII.length > 0).length;
    const totalPIIDetected = results.reduce((sum, result) => sum + result.detectedPII.length, 0);
    const averageConfidence = results.reduce((sum, result) => sum + result.confidence, 0) / totalTexts;
    
    const piiTypeDistribution: Record<string, number> = {};
    results.forEach(result => {
      result.detectedPII.forEach(pii => {
        piiTypeDistribution[pii.type] = (piiTypeDistribution[pii.type] || 0) + 1;
      });
    });

    return {
      totalTexts,
      textsWithPII,
      totalPIIDetected,
      averageConfidence,
      piiTypeDistribution
    };
  }
}

// Singleton instance
export const piiFilter = new PIIFilter();
