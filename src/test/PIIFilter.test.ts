import { piiFilter } from '../utils/pii-filter.js';

describe('PIIFilter', () => {
  describe('filterPII', () => {
    it('should filter email addresses', () => {
      const text = 'Contact me at john.doe@example.com for more info';
      const result = piiFilter.filterPII(text);
      
      expect(result.cleanedText).toBe('Contact me at [EMAIL_REDACTED] for more info');
      expect(result.detectedPII).toHaveLength(1);
      expect(result.detectedPII[0].type).toBe('email');
      expect(result.detectedPII[0].value).toBe('john.doe@example.com');
      expect(result.detectedPII[0].confidence).toBe(0.95);
    });

    it('should filter phone numbers', () => {
      const text = 'Call me at (555) 123-4567 tomorrow';
      const result = piiFilter.filterPII(text);
      
      expect(result.cleanedText).toBe('Call me at [PHONE_REDACTED] tomorrow');
      expect(result.detectedPII).toHaveLength(1);
      expect(result.detectedPII[0].type).toBe('phone');
      expect(result.detectedPII[0].value).toBe('(555) 123-4567');
      expect(result.detectedPII[0].confidence).toBe(0.90);
    });

    it('should filter usernames', () => {
      const text = 'Thanks @johndoe for the help';
      const result = piiFilter.filterPII(text);
      
      expect(result.cleanedText).toBe('Thanks [USERNAME_REDACTED] for the help');
      expect(result.detectedPII).toHaveLength(1);
      expect(result.detectedPII[0].type).toBe('username');
      expect(result.detectedPII[0].value).toBe('@johndoe');
      expect(result.detectedPII[0].confidence).toBe(0.85);
    });

    it('should filter multiple PII types in one text', () => {
      const text = 'Email me at john@example.com or call (555) 123-4567. Thanks @johndoe!';
      const result = piiFilter.filterPII(text);
      
      expect(result.cleanedText).toBe('Email me at [EMAIL_REDACTED] or call [PHONE_REDACTED]. Thanks [USERNAME_REDACTED]!');
      expect(result.detectedPII).toHaveLength(3);
    });

    it('should return original text if no PII detected', () => {
      const text = 'This is a clean review with no personal information';
      const result = piiFilter.filterPII(text);
      
      expect(result.cleanedText).toBe(text);
      expect(result.detectedPII).toHaveLength(0);
      expect(result.confidence).toBe(0);
    });
  });

  describe('filterPIIWithContext', () => {
    it('should apply context-specific filtering for reviews', () => {
      const text = 'My app_id is abc123 and my device_id is xyz789';
      const result = piiFilter.filterPIIWithContext(text, { isReview: true });
      
      expect(result.cleanedText).toBe('My [APP_ID] is abc123 and my [DEVICE_ID] is xyz789');
    });

    it('should apply source-specific filtering for App Store', () => {
      const text = 'I need to use my Apple ID to login';
      const result = piiFilter.filterPIIWithContext(text, { source: 'app_store' });
      
      expect(result.cleanedText).toBe('I need to use my [APPLE_ID] to login');
    });

    it('should apply source-specific filtering for Play Store', () => {
      const text = 'I use my Google Account for sync';
      const result = piiFilter.filterPIIWithContext(text, { source: 'play_store' });
      
      expect(result.cleanedText).toBe('I use my [GOOGLE_ACCOUNT] for sync');
    });
  });

  describe('validateFiltering', () => {
    it('should validate successful filtering', () => {
      const originalText = 'Contact me at john@example.com';
      const filteredText = 'Contact me at [EMAIL_REDACTED]';
      const result = piiFilter.validateFiltering(originalText, filteredText);
      
      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
      expect(result.score).toBe(100);
    });

    it('should detect remaining PII', () => {
      const originalText = 'Contact me at john@example.com';
      const filteredText = 'Contact me at john@example.com'; // Not filtered
      const result = piiFilter.validateFiltering(originalText, filteredText);
      
      expect(result.isValid).toBe(false);
      expect(result.issues).toContain('Email addresses still present');
      expect(result.score).toBeLessThan(100);
    });

    it('should detect over-filtering', () => {
      const originalText = 'Contact me at john@example.com for help';
      const filteredText = '[REDACTED] [REDACTED] [REDACTED]'; // Over-filtered
      const result = piiFilter.validateFiltering(originalText, filteredText);
      
      expect(result.isValid).toBe(false);
      expect(result.issues).toContain('Text may be over-filtered');
      expect(result.score).toBeLessThan(100);
    });
  });

  describe('filterPIIBatch', () => {
    it('should filter multiple texts', () => {
      const texts = [
        'Email me at john@example.com',
        'Call me at (555) 123-4567',
        'This is clean text',
      ];
      
      const results = piiFilter.filterPIIBatch(texts);
      
      expect(results).toHaveLength(3);
      expect(results[0].detectedPII).toHaveLength(1);
      expect(results[1].detectedPII).toHaveLength(1);
      expect(results[2].detectedPII).toHaveLength(0);
    });

    it('should handle errors gracefully', () => {
      const texts = [
        'Valid text',
        null as any, // Invalid input
        'Another valid text',
      ];
      
      const results = piiFilter.filterPIIBatch(texts);
      
      expect(results).toHaveLength(3);
      expect(results[0].detectedPII).toBeDefined();
      expect(results[1].detectedPII).toHaveLength(0); // Error case
      expect(results[2].detectedPII).toBeDefined();
    });
  });

  describe('getPIIStatistics', () => {
    it('should calculate correct statistics', () => {
      const results = [
        {
          originalText: 'Email me at john@example.com',
          cleanedText: 'Email me at [EMAIL_REDACTED]',
          detectedPII: [{ type: 'email', value: 'john@example.com', position: { start: 0, end: 20 }, confidence: 0.95 }],
          confidence: 0.95,
        },
        {
          originalText: 'Call me at (555) 123-4567',
          cleanedText: 'Call me at [PHONE_REDACTED]',
          detectedPII: [{ type: 'phone', value: '(555) 123-4567', position: { start: 0, end: 14 }, confidence: 0.90 }],
          confidence: 0.90,
        },
        {
          originalText: 'Clean text',
          cleanedText: 'Clean text',
          detectedPII: [],
          confidence: 0,
        },
      ];
      
      const stats = piiFilter.getPIIStatistics(results);
      
      expect(stats.totalTexts).toBe(3);
      expect(stats.textsWithPII).toBe(2);
      expect(stats.totalPIIDetected).toBe(2);
      expect(stats.averageConfidence).toBeCloseTo(0.617, 3);
      expect(stats.piiTypeDistribution).toEqual({
        email: 1,
        phone: 1,
      });
    });
  });
});
