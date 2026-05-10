import { logger } from '../../utils/logger.js';

export interface GroqLLMConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  maxTokens: number;
  temperature: number;
}

export interface GroqResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface ThemeClassificationRequest {
  reviews: Array<{
    id: string;
    title: string;
    text: string;
    rating: number;
    source: string;
  }>;
  existingThemes?: string[];
  maxThemes?: number;
}

export interface ThemeClassificationResponse {
  themes: Array<{
    name: string;
    description: string;
    confidence: number;
    reviewIds: string[];
    sentiment: 'positive' | 'negative' | 'neutral';
  }>;
  unclassifiedReviews: string[];
  summary: {
    totalReviews: number;
    classifiedReviews: number;
    themesFound: number;
  };
}

export interface SentimentAnalysisRequest {
  text: string;
  context?: {
    rating?: number;
    theme?: string;
    source?: string;
  };
}

export interface SentimentAnalysisResponse {
  sentiment: 'positive' | 'negative' | 'neutral';
  confidence: number;
  emotions: {
    joy: number;
    anger: number;
    fear: number;
    sadness: number;
    surprise: number;
  };
  keyPhrases: string[];
}

export interface QuoteSelectionRequest {
  theme: string;
  reviews: Array<{
    id: string;
    title: string;
    text: string;
    rating: number;
    helpfulness: number;
    sentiment: string;
  }>;
  maxQuotes?: number;
  maxLength?: number;
}

export interface QuoteSelectionResponse {
  quotes: Array<{
    text: string;
    reviewId: string;
    rating: number;
    sentiment: string;
    relevanceScore: number;
  }>;
  summary: {
    theme: string;
    totalReviews: number;
    selectedQuotes: number;
  };
}

export interface ActionItemGenerationRequest {
  themes: Array<{
    name: string;
    description: string;
    sentiment: string;
    reviewCount: number;
    negativeSentimentRatio: number;
  }>;
  maxActionItems?: number;
}

export interface ActionItemGenerationResponse {
  actionItems: Array<{
    title: string;
    description: string;
    priority: 'high' | 'medium' | 'low';
    estimatedEffort: 'low' | 'medium' | 'high';
    theme: string;
    rationale: string;
  }>;
  summary: {
    totalThemes: number;
    actionItemsGenerated: number;
    highPriorityItems: number;
  };
}

export class GroqLLMService {
  private config: GroqLLMConfig;
  private baseUrl = 'https://api.groq.com/openai/v1';
  private defaultModel = 'llama3-8b-8192';

  constructor(config?: Partial<GroqLLMConfig>) {
    this.config = {
      apiKey: config?.apiKey || process.env.GROQ_API_KEY || '',
      model: config?.model || this.defaultModel,
      baseUrl: config?.baseUrl || this.baseUrl,
      maxTokens: config?.maxTokens || 4096,
      temperature: config?.temperature || 0.3
    };

    if (!this.config.apiKey) {
      throw new Error('Groq API key is required. Set GROQ_API_KEY environment variable.');
    }
  }

  private async makeRequest(endpoint: string, payload: any): Promise<any> {
    const url = `${this.config.baseUrl}${endpoint}`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.config.model,
        ...payload,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Groq API error: ${response.status} - ${errorText}`);
    }

    return response.json();
  }

  async classifyThemes(request: ThemeClassificationRequest): Promise<ThemeClassificationResponse> {
    const endTimer = logger.startTimer('groq_theme_classification');
    
    try {
      const prompt = this.buildThemeClassificationPrompt(request);
      
      const response: GroqResponse = await this.makeRequest('/chat/completions', {
        messages: [
          {
            role: 'system',
            content: `You are an expert at analyzing app store reviews and identifying recurring themes. Your task is to group reviews into meaningful themes that represent user feedback patterns.

Key requirements:
- Maximum ${request.maxThemes || 5} themes
- Each theme must have at least 3 reviews
- Theme names should be clear and concise (2-4 words)
- Provide confidence scores (0.0-1.0)
- Include sentiment analysis per theme
- Use existing themes if provided: ${request.existingThemes?.join(', ') || 'None'}

Response format must be valid JSON.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        response_format: { type: 'json_object' }
      });

      const content = response.choices[0].message.content;
      const result = JSON.parse(content);

      endTimer();
      
      logger.info('Theme classification completed', {
        totalReviews: request.reviews.length,
        themesFound: result.themes?.length || 0,
        model: this.config.model,
        tokensUsed: response.usage.total_tokens
      });

      return result;

    } catch (error) {
      endTimer();
      logger.error('Theme classification failed', error);
      throw error;
    }
  }

  async analyzeSentiment(request: SentimentAnalysisRequest): Promise<SentimentAnalysisResponse> {
    const endTimer = logger.startTimer('groq_sentiment_analysis');
    
    try {
      const prompt = this.buildSentimentAnalysisPrompt(request);
      
      const response: GroqResponse = await this.makeRequest('/chat/completions', {
        messages: [
          {
            role: 'system',
            content: `You are an expert at sentiment analysis. Analyze the given text and provide detailed sentiment information.

Requirements:
- Classify sentiment as positive, negative, or neutral
- Provide confidence score (0.0-1.0)
- Identify emotions (joy, anger, fear, sadness, surprise) with intensity scores (0.0-1.0)
- Extract key phrases that indicate sentiment
- Consider context: rating=${request.context?.rating}, theme=${request.context?.theme}

Response format must be valid JSON.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        response_format: { type: 'json_object' }
      });

      const content = response.choices[0].message.content;
      const result = JSON.parse(content);

      endTimer();
      
      logger.debug('Sentiment analysis completed', {
        textLength: request.text.length,
        sentiment: result.sentiment,
        confidence: result.confidence,
        tokensUsed: response.usage.total_tokens
      });

      return result;

    } catch (error) {
      endTimer();
      logger.error('Sentiment analysis failed', error);
      throw error;
    }
  }

  async selectQuotes(request: QuoteSelectionRequest): Promise<QuoteSelectionResponse> {
    const endTimer = logger.startTimer('groq_quote_selection');
    
    try {
      const prompt = this.buildQuoteSelectionPrompt(request);
      
      const response: GroqResponse = await this.makeRequest('/chat/completions', {
        messages: [
          {
            role: 'system',
            content: `You are an expert at selecting representative quotes from user reviews. Your task is to choose the best quotes that capture the essence of user feedback for a specific theme.

Requirements:
- Select maximum ${request.maxQuotes || 3} quotes
- Each quote maximum ${request.maxLength || 50} characters
- Prioritize reviews with high helpfulness scores
- Include diverse perspectives (positive and negative)
- Quotes should be impactful and representative
- Provide relevance scores (0.0-1.0)

Response format must be valid JSON.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        response_format: { type: 'json_object' }
      });

      const content = response.choices[0].message.content;
      const result = JSON.parse(content);

      endTimer();
      
      logger.info('Quote selection completed', {
        theme: request.theme,
        totalReviews: request.reviews.length,
        selectedQuotes: result.quotes?.length || 0,
        tokensUsed: response.usage.total_tokens
      });

      return result;

    } catch (error) {
      endTimer();
      logger.error('Quote selection failed', error);
      throw error;
    }
  }

  async generateActionItems(request: ActionItemGenerationRequest): Promise<ActionItemGenerationResponse> {
    const endTimer = logger.startTimer('groq_action_generation');
    
    try {
      const prompt = this.buildActionItemGenerationPrompt(request);
      
      const response: GroqResponse = await this.makeRequest('/chat/completions', {
        messages: [
          {
            role: 'system',
            content: `You are an expert product manager who can analyze user feedback and generate actionable improvement items. Your task is to create specific, actionable items based on theme analysis.

Requirements:
- Generate maximum ${request.maxActionItems || 3} action items
- Prioritize themes with high negative sentiment ratio
- Items should be specific and measurable
- Assign priority levels (high, medium, low)
- Estimate effort required (low, medium, high)
- Provide clear rationale for each item
- Focus on high-impact, low-effort improvements

Response format must be valid JSON.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        response_format: { type: 'json_object' }
      });

      const content = response.choices[0].message.content;
      const result = JSON.parse(content);

      endTimer();
      
      logger.info('Action item generation completed', {
        totalThemes: request.themes.length,
        actionItemsGenerated: result.actionItems?.length || 0,
        highPriorityItems: result.actionItems?.filter((item: any) => item.priority === 'high').length || 0,
        tokensUsed: response.usage.total_tokens
      });

      return result;

    } catch (error) {
      endTimer();
      logger.error('Action item generation failed', error);
      throw error;
    }
  }

  private buildThemeClassificationPrompt(request: ThemeClassificationRequest): string {
    const reviewsText = request.reviews.map(review => 
      `Review ID: ${review.id}\nRating: ${review.rating}/5\nTitle: ${review.title}\nText: ${review.text}\nSource: ${review.source}\n---`
    ).join('\n');

    return `Please analyze the following app store reviews and identify recurring themes:

${reviewsText}

Instructions:
1. Group similar reviews into themes
2. Each theme must have at least 3 reviews
3. Maximum ${request.maxThemes || 5} themes
4. For each theme, provide:
   - Clear, concise name (2-4 words)
   - Brief description
   - Confidence score (0.0-1.0)
   - List of review IDs in this theme
   - Overall sentiment (positive/negative/neutral)
5. List any reviews that don't fit into themes

Please provide the analysis in JSON format with this structure:
{
  "themes": [
    {
      "name": "Theme Name",
      "description": "Brief description",
      "confidence": 0.85,
      "reviewIds": ["id1", "id2", "id3"],
      "sentiment": "negative"
    }
  ],
  "unclassifiedReviews": ["id4", "id5"],
  "summary": {
    "totalReviews": 50,
    "classifiedReviews": 45,
    "themesFound": 5
  }
}`;
  }

  private buildSentimentAnalysisPrompt(request: SentimentAnalysisRequest): string {
    const contextInfo = request.context ? 
      `\nContext: Rating=${request.context.rating}, Theme=${request.context.theme}, Source=${request.context.source}` : '';

    return `Please analyze the sentiment of the following text:

Text: "${request.text}"
${contextInfo}

Instructions:
1. Determine overall sentiment (positive, negative, neutral)
2. Provide confidence score (0.0-1.0)
3. Analyze emotions present (joy, anger, fear, sadness, surprise) with intensity scores (0.0-1.0)
4. Extract key phrases that indicate sentiment

Please provide the analysis in JSON format with this structure:
{
  "sentiment": "negative",
  "confidence": 0.92,
  "emotions": {
    "joy": 0.1,
    "anger": 0.7,
    "fear": 0.2,
    "sadness": 0.3,
    "surprise": 0.1
  },
  "keyPhrases": ["frustrating", "waste of time", "doesn't work"]
}`;
  }

  private buildQuoteSelectionPrompt(request: QuoteSelectionRequest): string {
    const reviewsText = request.reviews.map(review => 
      `Review ID: ${review.id}\nRating: ${review.rating}/5\nHelpfulness: ${review.helpfulness}\nSentiment: ${review.sentiment}\nText: "${review.text}"`
    ).join('\n\n');

    return `Please select the most representative quotes from these reviews for theme: "${request.theme}"

Reviews:
${reviewsText}

Instructions:
1. Select maximum ${request.maxQuotes || 3} quotes
2. Each quote maximum ${request.maxLength || 50} characters
3. Prioritize reviews with high helpfulness scores
4. Include diverse perspectives (both positive and negative if available)
5. Quotes should be impactful and representative of the theme
6. Provide relevance scores (0.0-1.0)

Please provide the selection in JSON format with this structure:
{
  "quotes": [
    {
      "text": "Quote text here",
      "reviewId": "review_id",
      "rating": 5,
      "sentiment": "positive",
      "relevanceScore": 0.95
    }
  ],
  "summary": {
    "theme": "Theme Name",
    "totalReviews": 15,
    "selectedQuotes": 3
  }
}`;
  }

  private buildActionItemGenerationPrompt(request: ActionItemGenerationRequest): string {
    const themesText = request.themes.map(theme => 
      `Theme: ${theme.name}\nDescription: ${theme.description}\nSentiment: ${theme.sentiment}\nReview Count: ${theme.reviewCount}\nNegative Sentiment Ratio: ${(theme.negativeSentimentRatio * 100).toFixed(1)}%`
    ).join('\n\n');

    return `Please generate actionable improvement items based on the following theme analysis:

${themesText}

Instructions:
1. Generate maximum ${request.maxActionItems || 3} action items
2. Prioritize themes with high negative sentiment ratio
3. Items should be specific, measurable, and actionable
4. Assign priority levels (high, medium, low)
5. Estimate effort required (low, medium, high)
6. Provide clear rationale for each item
7. Focus on high-impact, low-effort improvements

Please provide the action items in JSON format with this structure:
{
  "actionItems": [
    {
      "title": "Action Item Title",
      "description": "Detailed description of what needs to be done",
      "priority": "high",
      "estimatedEffort": "low",
      "theme": "Theme Name",
      "rationale": "Why this action is important based on user feedback"
    }
  ],
  "summary": {
    "totalThemes": 5,
    "actionItemsGenerated": 3,
    "highPriorityItems": 2
  }
}`;
  }

  async testConnection(): Promise<boolean> {
    try {
      const response: GroqResponse = await this.makeRequest('/chat/completions', {
        messages: [
          {
            role: 'user',
            content: 'Hello, can you respond with just "OK" to test the connection?'
          }
        ],
        max_tokens: 10
      });

      const content = response.choices[0].message.content;
      return content.toLowerCase().includes('ok');
    } catch (error) {
      logger.error('Groq connection test failed', error);
      return false;
    }
  }

  getModelInfo(): { model: string; maxTokens: number; temperature: number } {
    return {
      model: this.config.model,
      maxTokens: this.config.maxTokens,
      temperature: this.config.temperature
    };
  }
}

// Singleton instance
export const groqLLMService = new GroqLLMService();
