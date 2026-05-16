import { GoogleDocsService, GoogleDocsConfig, WeeklyPulseData } from '../services/content-generation/GoogleDocsService.js';

// Mock fetch for testing
global.fetch = jest.fn();

describe('GoogleDocsService', () => {
  let googleDocsService: GoogleDocsService;
  let config: GoogleDocsConfig;

  beforeEach(() => {
    config = {
      serverUrl: 'https://test-mcp-server.example.com',
    };
    googleDocsService = new GoogleDocsService(config);
    jest.clearAllMocks();
  });

  describe('createDocument', () => {
    it('should create a document successfully (mock)', async () => {
      const result = await googleDocsService.createDocument('Test Document');

      expect(result.success).toBe(true);
      expect(result.documentId).toBeDefined();
      expect(result.documentUrl).toBeDefined();
      expect(result.documentUrl).toContain('docs.google.com');
    });
  });

  describe('appendToDocument', () => {
    it('should append content to document successfully', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          status: 'success',
          message: 'Content appended to document',
          document_id: 'test-doc-id',
        }),
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce(mockResponse);

      const result = await googleDocsService.appendToDocument('test-doc-id', 'Test content');

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('test-doc-id');
      expect(global.fetch).toHaveBeenCalledWith(
        'https://test-mcp-server.example.com/append_to_doc',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            doc_id: 'test-doc-id',
            content: 'Test content',
          }),
        })
      );
    });

    it('should handle API error response', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          status: 'error',
          message: 'Document not found',
        }),
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce(mockResponse);

      const result = await googleDocsService.appendToDocument('invalid-doc-id', 'Test content');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Document not found');
    });

    it('should retry on failure', async () => {
      const mockErrorResponse = {
        ok: false,
        statusText: 'Internal Server Error',
      };

      const mockSuccessResponse = {
        ok: true,
        json: async () => ({
          status: 'success',
          message: 'Content appended to document',
          document_id: 'test-doc-id',
        }),
      };

      (global.fetch as jest.Mock)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce(mockSuccessResponse);

      const result = await googleDocsService.appendToDocument('test-doc-id', 'Test content');

      expect(result.success).toBe(true);
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('should fail after max retry attempts', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      const result = await googleDocsService.appendToDocument('test-doc-id', 'Test content');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Failed after 3 attempts');
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });
  });

  describe('shareDocument', () => {
    it('should share document successfully (mock)', async () => {
      const result = await googleDocsService.shareDocument('test-doc-id', ['test@example.com'], 'reader');

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('test-doc-id');
    });
  });

  describe('generateWeeklyPulseDocument', () => {
    it('should generate weekly pulse document successfully', async () => {
      const mockCreateResponse = {
        ok: true,
        json: async () => ({
          status: 'success',
          documentId: 'test-doc-id',
          documentUrl: 'https://docs.google.com/document/d/test-doc-id',
        }),
      };

      const mockAppendResponse = {
        ok: true,
        json: async () => ({
          status: 'success',
          message: 'Content appended to document',
          document_id: 'test-doc-id',
        }),
      };

      (global.fetch as jest.Mock)
        .mockResolvedValueOnce(mockCreateResponse)
        .mockResolvedValueOnce(mockAppendResponse);

      const pulseData: WeeklyPulseData = {
        week: 'Jan 1 - Jan 7, 2024',
        dateRange: 'Jan 1 - Jan 7, 2024',
        totalReviews: 100,
        themes: [
          {
            name: 'Performance Issues',
            description: 'Users experiencing slow app performance',
            sentiment: 'negative',
            confidence: 0.9,
            reviewCount: 45,
          },
        ],
        quotes: [
          {
            text: 'App is very slow',
            theme: 'Performance Issues',
            rating: 2,
            sentiment: 'negative',
          },
        ],
        actionItems: [
          {
            title: 'Optimize app performance',
            description: 'Investigate and fix performance bottlenecks',
            priority: 'high',
            theme: 'Performance Issues',
          },
        ],
        summary: {
          negativeThemes: 1,
          positiveThemes: 0,
          topIssues: ['Performance Issues'],
          topPraises: [],
        },
      };

      const result = await googleDocsService.generateWeeklyPulseDocument(pulseData);

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('test-doc-id');
      expect(result.documentUrl).toBeDefined();
    });

    it('should handle document creation failure', async () => {
      const mockResponse = {
        ok: false,
        statusText: 'Bad Request',
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce(mockResponse);

      const pulseData: WeeklyPulseData = {
        week: 'Jan 1 - Jan 7, 2024',
        dateRange: 'Jan 1 - Jan 7, 2024',
        totalReviews: 100,
        themes: [],
        quotes: [],
        actionItems: [],
        summary: {
          negativeThemes: 0,
          positiveThemes: 0,
          topIssues: [],
          topPraises: [],
        },
      };

      const result = await googleDocsService.generateWeeklyPulseDocument(pulseData);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('testConnection', () => {
    it('should return true when connection is successful', async () => {
      const mockResponse = {
        ok: true,
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce(mockResponse);

      const result = await googleDocsService.testConnection();

      expect(result).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        'https://test-mcp-server.example.com/',
        expect.objectContaining({
          method: 'GET',
        })
      );
    });

    it('should return false when connection fails', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Connection failed'));

      const result = await googleDocsService.testConnection();

      expect(result).toBe(false);
    });
  });

  describe('generateWeeklyPulseContent', () => {
    it('should generate properly formatted content', () => {
      const pulseData: WeeklyPulseData = {
        week: 'Jan 1 - Jan 7, 2024',
        dateRange: 'Jan 1 - Jan 7, 2024',
        totalReviews: 100,
        themes: [
          {
            name: 'Performance Issues',
            description: 'Users experiencing slow app performance',
            sentiment: 'negative',
            confidence: 0.9,
            reviewCount: 45,
          },
          {
            name: 'Great UI',
            description: 'Users love the new interface',
            sentiment: 'positive',
            confidence: 0.95,
            reviewCount: 30,
          },
        ],
        quotes: [
          {
            text: 'App is very slow',
            theme: 'Performance Issues',
            rating: 2,
            sentiment: 'negative',
          },
        ],
        actionItems: [
          {
            title: 'Optimize performance',
            description: 'Fix performance bottlenecks',
            priority: 'high',
            theme: 'Performance Issues',
          },
        ],
        summary: {
          negativeThemes: 1,
          positiveThemes: 1,
          topIssues: ['Performance Issues'],
          topPraises: ['Great UI'],
        },
      };

      // Access private method through type assertion for testing
      const content = (googleDocsService as any).generateWeeklyPulseContent(pulseData);

      expect(content).toContain('# Weekly Pulse Report - Jan 1 - Jan 7, 2024');
      expect(content).toContain('## Executive Summary');
      expect(content).toContain('Total Reviews Analyzed: 100');
      expect(content).toContain('Negative Themes: 1');
      expect(content).toContain('Positive Themes: 1');
      expect(content).toContain('## Themes Analysis');
      expect(content).toContain('### 1. Performance Issues');
      expect(content).toContain('### 2. Great UI');
      expect(content).toContain('## Representative Quotes');
      expect(content).toContain('"App is very slow"');
      expect(content).toContain('## Action Items');
      expect(content).toContain('### 1. Optimize performance [HIGH]');
    });
  });
});
