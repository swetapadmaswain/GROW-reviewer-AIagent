export interface Review {
  id: string;
  rating: number;
  title: string;
  text: string;
  date: Date;
  source: 'app_store' | 'play_store';
  version?: string;
  device?: string;
  helpfulness?: number;
  processed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Theme {
  id: string;
  name: string;
  description: string;
  reviews: Review[];
  sentiment: 'positive' | 'negative' | 'neutral';
  priority: number;
  keywords: string[];
  confidence?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ActionItem {
  id: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  themeId: string;
  status: 'pending' | 'in_progress' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

export interface WeeklyPulse {
  id: string;
  week: Date;
  topThemes: Theme[];
  userQuotes: string[];
  actionItems: ActionItem[];
  documentId?: string;
  emailId?: string;
  status: 'draft' | 'generated' | 'sent';
  createdAt: Date;
  updatedAt: Date;
}

export interface MCPResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: Date;
}

export interface ReviewFetchOptions {
  startDate: Date;
  endDate: Date;
  source: 'app_store' | 'play_store' | 'both';
  minRating?: number;
  maxRating?: number;
  limit?: number;
}

export interface ThemeClassificationResult {
  themeId: string;
  confidence: number;
  sentiment: 'positive' | 'negative' | 'neutral';
  keywords: string[];
}

export interface DocumentTemplate {
  id: string;
  name: string;
  content: string;
  variables: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface SystemMetrics {
  reviewIngestionRate: number;
  themeProcessingAccuracy: number;
  documentGenerationTime: number;
  emailDeliveryRate: number;
  systemUptime: number;
  errorRate: number;
  lastUpdated: Date;
}

export interface PIIResult {
  originalText: string;
  cleanedText: string;
  detectedPII: PIIType[];
  confidence: number;
}

export interface PIIType {
  type: 'email' | 'phone' | 'name' | 'address' | 'username' | 'id';
  value: string;
  position: { start: number; end: number };
  confidence: number;
}
