import { DocumentGenerationService, DocumentGenerationOptions } from '../services/content-generation/DocumentGenerationService.js';
import { WeeklyPulseModel } from '../models/WeeklyPulse.js';
import { ThemeModel } from '../models/Theme.js';
import { ReviewModel } from '../models/Review.js';

// Mock GoogleDocsService
jest.mock('../services/content-generation/GoogleDocsService.js');

describe('DocumentGenerationService', () => {
  let documentGenerationService: DocumentGenerationService;
  let mockGoogleDocsService: any;

  beforeEach(() => {
    mockGoogleDocsService = {
      generateWeeklyPulseDocument: jest.fn(),
      createDocument: jest.fn(),
      appendToDocument: jest.fn(),
      shareDocument: jest.fn(),
      testConnection: jest.fn(),
    };

    // Mock the module to return our mock
    jest.doMock('../services/content-generation/GoogleDocsService.js', () => ({
      GoogleDocsService: jest.fn().mockImplementation(() => mockGoogleDocsService),
    }));

    documentGenerationService = new DocumentGenerationService({
      serverUrl: 'https://test-mcp-server.example.com',
    });

    jest.clearAllMocks();
  });

  describe('generateWeeklyPulseDocument', () => {
    it('should generate weekly pulse document successfully', async () => {
      const weeklyPulse = new WeeklyPulseModel({
        week: new Date('2024-01-01'),
        topThemes: [
          new ThemeModel({
            name: 'Performance Issues',
            description: 'Users experiencing slow app performance',
            sentiment: 'negative',
            priority: 10,
            keywords: ['slow', 'performance'],
            reviews: [],
          }),
        ],
        userQuotes: ['App is very slow'],
        actionItems: [],
      });

      mockGoogleDocsService.generateWeeklyPulseDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        documentUrl: 'https://docs.google.com/document/d/test-doc-id',
        timestamp: new Date().toISOString(),
      });

      const result = await documentGenerationService.generateWeeklyPulseDocument(weeklyPulse);

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('test-doc-id');
      expect(weeklyPulse.documentId).toBe('test-doc-id');
      expect(weeklyPulse.status).toBe('generated');
    });

    it('should auto-share document when requested', async () => {
      const weeklyPulse = new WeeklyPulseModel({
        week: new Date('2024-01-01'),
        topThemes: [],
        userQuotes: [],
        actionItems: [],
      });

      const options: DocumentGenerationOptions = {
        autoShare: true,
        shareEmails: ['test@example.com'],
        shareRole: 'reader',
      };

      mockGoogleDocsService.generateWeeklyPulseDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        documentUrl: 'https://docs.google.com/document/d/test-doc-id',
        timestamp: new Date().toISOString(),
      });

      mockGoogleDocsService.shareDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        timestamp: new Date().toISOString(),
      });

      const result = await documentGenerationService.generateWeeklyPulseDocument(weeklyPulse, options);

      expect(result.success).toBe(true);
      expect(mockGoogleDocsService.shareDocument).toHaveBeenCalledWith(
        'test-doc-id',
        ['test@example.com'],
        'reader'
      );
    });

    it('should handle document generation failure', async () => {
      const weeklyPulse = new WeeklyPulseModel({
        week: new Date('2024-01-01'),
        topThemes: [],
        userQuotes: [],
        actionItems: [],
      });

      mockGoogleDocsService.generateWeeklyPulseDocument.mockResolvedValue({
        success: false,
        error: 'Failed to generate document',
        timestamp: new Date().toISOString(),
      });

      const result = await documentGenerationService.generateWeeklyPulseDocument(weeklyPulse);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to generate document');
    });

    it('should handle auto-share failure gracefully', async () => {
      const weeklyPulse = new WeeklyPulseModel({
        week: new Date('2024-01-01'),
        topThemes: [],
        userQuotes: [],
        actionItems: [],
      });

      const options: DocumentGenerationOptions = {
        autoShare: true,
        shareEmails: ['test@example.com'],
      };

      mockGoogleDocsService.generateWeeklyPulseDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        documentUrl: 'https://docs.google.com/document/d/test-doc-id',
        timestamp: new Date().toISOString(),
      });

      mockGoogleDocsService.shareDocument.mockResolvedValue({
        success: false,
        error: 'Failed to share',
        timestamp: new Date().toISOString(),
      });

      const result = await documentGenerationService.generateWeeklyPulseDocument(weeklyPulse, options);

      // Should still succeed even if sharing fails
      expect(result.success).toBe(true);
    });
  });

  describe('generateCustomDocument', () => {
    it('should generate custom document successfully', async () => {
      mockGoogleDocsService.createDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        documentUrl: 'https://docs.google.com/document/d/test-doc-id',
        timestamp: new Date().toISOString(),
      });

      mockGoogleDocsService.appendToDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        timestamp: new Date().toISOString(),
      });

      const result = await documentGenerationService.generateCustomDocument(
        'Test Document',
        'This is test content'
      );

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('test-doc-id');
      expect(mockGoogleDocsService.createDocument).toHaveBeenCalledWith('Test Document');
      expect(mockGoogleDocsService.appendToDocument).toHaveBeenCalledWith('test-doc-id', 'This is test content');
    });

    it('should handle document creation failure', async () => {
      mockGoogleDocsService.createDocument.mockResolvedValue({
        success: false,
        error: 'Failed to create document',
        timestamp: new Date().toISOString(),
      });

      const result = await documentGenerationService.generateCustomDocument(
        'Test Document',
        'Content'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to create document');
      expect(mockGoogleDocsService.appendToDocument).not.toHaveBeenCalled();
    });
  });

  describe('appendToDocument', () => {
    it('should append content to existing document', async () => {
      mockGoogleDocsService.appendToDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        timestamp: new Date().toISOString(),
      });

      const result = await documentGenerationService.appendToDocument('test-doc-id', 'New content');

      expect(result.success).toBe(true);
      expect(mockGoogleDocsService.appendToDocument).toHaveBeenCalledWith('test-doc-id', 'New content');
    });
  });

  describe('shareDocument', () => {
    it('should share document with specified emails', async () => {
      mockGoogleDocsService.shareDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        timestamp: new Date().toISOString(),
      });

      const result = await documentGenerationService.shareDocument(
        'test-doc-id',
        ['user1@example.com', 'user2@example.com'],
        'writer'
      );

      expect(result.success).toBe(true);
      expect(mockGoogleDocsService.shareDocument).toHaveBeenCalledWith(
        'test-doc-id',
        ['user1@example.com', 'user2@example.com'],
        'writer'
      );
    });
  });

  describe('testConnection', () => {
    it('should test connection to MCP server', async () => {
      mockGoogleDocsService.testConnection.mockResolvedValue(true);

      const result = await documentGenerationService.testConnection();

      expect(result).toBe(true);
      expect(mockGoogleDocsService.testConnection).toHaveBeenCalled();
    });

    it('should return false on connection failure', async () => {
      mockGoogleDocsService.testConnection.mockResolvedValue(false);

      const result = await documentGenerationService.testConnection();

      expect(result).toBe(false);
    });
  });

  describe('convertToPulseData', () => {
    it('should convert WeeklyPulseModel to WeeklyPulseData correctly', async () => {
      const review = new ReviewModel({
        rating: 2,
        title: 'Slow app',
        text: 'App is very slow',
        date: new Date('2024-01-01'),
        source: 'app_store',
        processed: false,
      });

      const theme = new ThemeModel({
        name: 'Performance Issues',
        description: 'Users experiencing slow app performance',
        sentiment: 'negative',
        priority: 10,
        keywords: ['slow', 'performance'],
        reviews: [review],
      });

      const weeklyPulse = new WeeklyPulseModel({
        week: new Date('2024-01-01'),
        topThemes: [theme],
        userQuotes: ['App is very slow'],
        actionItems: [],
      });

      mockGoogleDocsService.generateWeeklyPulseDocument.mockResolvedValue({
        success: true,
        documentId: 'test-doc-id',
        documentUrl: 'https://docs.google.com/document/d/test-doc-id',
        timestamp: new Date().toISOString(),
      });

      await documentGenerationService.generateWeeklyPulseDocument(weeklyPulse);

      const callArgs = mockGoogleDocsService.generateWeeklyPulseDocument.mock.calls[0][0];
      
      expect(callArgs.themes).toHaveLength(1);
      expect(callArgs.themes[0].name).toBe('Performance Issues');
      expect(callArgs.themes[0].sentiment).toBe('negative');
      expect(callArgs.themes[0].reviewCount).toBe(1);
      expect(callArgs.quotes).toHaveLength(1);
      expect(callArgs.quotes[0].text).toBe('App is very slow');
      expect(callArgs.summary.negativeThemes).toBe(1);
      expect(callArgs.summary.positiveThemes).toBe(0);
    });
  });
});
