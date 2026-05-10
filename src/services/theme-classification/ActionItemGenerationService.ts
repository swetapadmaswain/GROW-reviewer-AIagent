import { Theme, ActionItem } from '../../types/index.js';
import { groqLLMService } from './GroqLLMService.js';
import { groqRateLimiter } from './RateLimiter.js';
import { logger } from '../../utils/logger.js';

export interface ActionItemConfig {
  maxActionItems: number;
  minNegativeRatio: number;
  priorityWeights: {
    high: number;
    medium: number;
    low: number;
  };
  effortWeights: {
    low: number;
    medium: number;
    high: number;
  };
}

export interface ActionItemCandidate {
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  estimatedEffort: 'low' | 'medium' | 'high';
  theme: string;
  rationale: string;
  impactScore: number;
  feasibilityScore: number;
  finalScore: number;
}

export interface ActionGenerationResult {
  actionItems: ActionItem[];
  metrics: {
    totalThemes: number;
    negativeThemes: number;
    actionItemsGenerated: number;
    highPriorityItems: number;
    averageImpactScore: number;
    processingTime: number;
  };
}

export class ActionItemGenerationService {
  private config: ActionItemConfig;
  
  constructor(config?: Partial<ActionItemConfig>) {
    this.config = {
      maxActionItems: 3,
      minNegativeRatio: 0.3,
      priorityWeights: { high: 3, medium: 2, low: 1 },
      effortWeights: { low: 3, medium: 2, high: 1 },
      ...config
    };
  }

  async generateActionItems(themes: Theme[]): Promise<ActionGenerationResult> {
    const startTime = Date.now();
    logger.info('Starting action item generation', {
      totalThemes: themes.length,
      maxActionItems: this.config.maxActionItems
    });

    try {
      // Filter themes that need action items
      const actionableThemes = this.filterActionableThemes(themes);
      
      if (actionableThemes.length === 0) {
        logger.info('No actionable themes found');
        return {
          actionItems: [],
          metrics: {
            totalThemes: themes.length,
            negativeThemes: 0,
            actionItemsGenerated: 0,
            highPriorityItems: 0,
            averageImpactScore: 0,
            processingTime: Date.now() - startTime
          }
        };
      }

      // Check rate limits
      await groqRateLimiter.waitForAvailability();
      const rateLimitStatus = groqRateLimiter.canMakeRequest(1200);
      
      let actionItems: ActionItem[] = [];
      
      if (!rateLimitStatus.isRateLimited) {
        // Use LLM for intelligent action item generation
        const llmResult = await groqLLMService.generateActionItems({
          themes: actionableThemes.map(theme => ({
            name: theme.name,
            description: theme.description,
            sentiment: theme.sentiment,
            reviewCount: theme.reviews.length,
            negativeSentimentRatio: this.calculateNegativeSentimentRatio(theme)
          })),
          maxActionItems: this.config.maxActionItems
        });

        // Convert LLM results to ActionItem format
        actionItems = llmResult.actionItems.map((item, index) => ({
          id: `action_${index + 1}`,
          title: item.title,
          description: item.description,
          priority: item.priority,
          themeId: this.getThemeId(item.theme, themes),
          status: 'pending',
          estimatedImpact: this.calculateEstimatedImpact(item.priority, item.theme),
          createdAt: new Date(),
          updatedAt: new Date()
        }));

        // Record token usage
        groqRateLimiter.recordRequest({
          promptTokens: 800,
          completionTokens: 400,
          totalTokens: 1200
        });

        logger.info('LLM action item generation completed', {
          actionItemsGenerated: actionItems.length,
          highPriorityItems: actionItems.filter(item => item.priority === 'high').length
        });

      } else {
        logger.warn('Rate limited, using fallback action generation');
        actionItems = this.generateFallbackActionItems(actionableThemes);
      }

      const processingTime = Date.now() - startTime;
      const metrics = this.calculateGenerationMetrics(themes, actionableThemes, actionItems, processingTime);

      logger.info('Action item generation completed', {
        totalThemes: themes.length,
        actionableThemes: actionableThemes.length,
        actionItemsGenerated: actionItems.length,
        processingTime
      });

      return {
        actionItems,
        metrics
      };

    } catch (error) {
      logger.error('Action item generation failed', error);
      throw error;
    }
  }

  private filterActionableThemes(themes: Theme[]): Theme[] {
    return themes.filter(theme => {
      const negativeRatio = this.calculateNegativeSentimentRatio(theme);
      const reviewCount = theme.reviews.length;
      
      // Theme must have sufficient negative sentiment
      if (negativeRatio < this.config.minNegativeRatio) {
        logger.debug('Theme filtered: insufficient negative sentiment', {
          themeName: theme.name,
          negativeRatio,
          minRequired: this.config.minNegativeRatio
        });
        return false;
      }
      
      // Theme must have sufficient reviews
      if (reviewCount < 3) {
        logger.debug('Theme filtered: insufficient reviews', {
          themeName: theme.name,
          reviewCount,
          minRequired: 3
        });
        return false;
      }
      
      return true;
    });
  }

  private calculateNegativeSentimentRatio(theme: Theme): number {
    const negativeReviews = theme.reviews.filter(review => 
      review.sentiment === 'negative' || review.rating <= 2
    ).length;
    
    return theme.reviews.length > 0 ? negativeReviews / theme.reviews.length : 0;
  }

  private calculateEstimatedImpact(priority: string, themeName: string): 'low' | 'medium' | 'high' {
    // Base impact on priority
    let impact = 'medium';
    if (priority === 'high') impact = 'high';
    else if (priority === 'low') impact = 'low';
    
    // Adjust based on theme type
    const highImpactThemes = ['performance', 'bugs', 'crashes', 'security'];
    const lowImpactThemes = ['ui', 'design', 'cosmetic'];
    
    if (highImpactThemes.some(keyword => themeName.toLowerCase().includes(keyword))) {
      impact = 'high';
    } else if (lowImpactThemes.some(keyword => themeName.toLowerCase().includes(keyword))) {
      impact = 'low';
    }
    
    return impact as 'low' | 'medium' | 'high';
  }

  private getThemeId(themeName: string, themes: Theme[]): string {
    const theme = themes.find(t => t.name === themeName);
    return theme?.id || 'unknown_theme';
  }

  private generateFallbackActionItems(themes: Theme[]): ActionItem[] {
    const actionItems: ActionItem[] = [];
    
    // Generate rule-based action items for top negative themes
    const sortedThemes = themes
      .sort((a, b) => {
        const aPriority = this.calculateThemePriority(a);
        const bPriority = this.calculateThemePriority(b);
        return bPriority - aPriority;
      })
      .slice(0, this.config.maxActionItems);

    for (let i = 0; i < sortedThemes.length; i++) {
      const theme = sortedThemes[i];
      const actionItem = this.createRuleBasedActionItem(theme, i + 1);
      actionItems.push(actionItem);
    }

    logger.info('Generated fallback action items', {
      itemCount: actionItems.length,
      themes: sortedThemes.map(t => t.name)
    });

    return actionItems;
  }

  private calculateThemePriority(theme: Theme): number {
    const negativeRatio = this.calculateNegativeSentimentRatio(theme);
    const reviewCount = theme.reviews.length;
    const avgRating = theme.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount;
    
    // Priority calculation
    let priority = (negativeRatio * 0.5) + (reviewCount * 0.3) + ((5 - avgRating) * 0.2);
    
    return priority;
  }

  private createRuleBasedActionItem(theme: Theme, index: number): ActionItem {
    const actionTemplates: { [key: string]: { title: string; description: string; effort: string } } = {
      'performance': {
        title: 'Improve Performance & Speed',
        description: 'Address user complaints about slow loading, lag, and overall app performance',
        effort: 'high'
      },
      'bugs': {
        title: 'Fix Critical Bugs & Crashes',
        description: 'Resolve technical issues, crashes, and stability problems reported by users',
        effort: 'high'
      },
      'ui': {
        title: 'Enhance User Interface',
        description: 'Improve app layout, navigation, and overall user experience based on feedback',
        effort: 'medium'
      },
      'features': {
        title: 'Add Missing Features',
        description: 'Implement commonly requested features and functionality gaps identified by users',
        effort: 'medium'
      },
      'support': {
        title: 'Improve Customer Support',
        description: 'Enhance customer service response time and quality based on user feedback',
        effort: 'low'
      },
      'default': {
        title: `Address ${theme.name} Issues`,
        description: `Take action to resolve user concerns related to ${theme.description.toLowerCase()}`,
        effort: 'medium'
      }
    };

    // Find matching template
    let template = actionTemplates.default;
    const themeName = theme.name.toLowerCase();
    
    Object.entries(actionTemplates).forEach(([key, value]) => {
      if (themeName.includes(key)) {
        template = value;
      }
    });

    // Determine priority based on theme characteristics
    const negativeRatio = this.calculateNegativeSentimentRatio(theme);
    const reviewCount = theme.reviews.length;
    
    let priority: 'high' | 'medium' | 'low' = 'medium';
    if (negativeRatio > 0.7 || reviewCount > 10) {
      priority = 'high';
    } else if (negativeRatio > 0.4 || reviewCount > 5) {
      priority = 'medium';
    } else {
      priority = 'low';
    }

    return {
      id: `action_${index}`,
      title: template.title,
      description: template.description,
      priority,
      themeId: theme.id,
      status: 'pending',
      estimatedImpact: this.calculateEstimatedImpact(priority, theme.name),
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  private calculateGenerationMetrics(
    allThemes: Theme[],
    actionableThemes: Theme[],
    actionItems: ActionItem[],
    processingTime: number
  ): ActionGenerationResult['metrics'] {
    const totalThemes = allThemes.length;
    const negativeThemes = actionableThemes.length;
    const actionItemsGenerated = actionItems.length;
    const highPriorityItems = actionItems.filter(item => item.priority === 'high').length;
    
    // Calculate average impact score
    const impactScores = actionItems.map(item => {
      const weights = { high: 3, medium: 2, low: 1 };
      return weights[item.priority] || 1;
    });
    
    const averageImpactScore = actionItems.length > 0 
      ? impactScores.reduce((sum, score) => sum + score, 0) / impactScores.length 
      : 0;

    return {
      totalThemes,
      negativeThemes,
      actionItemsGenerated,
      highPriorityItems,
      averageImpactScore,
      processingTime
    };
  }

  // Quality validation
  validateActionItems(actionItems: ActionItem[]): {
    validItems: number;
    invalidItems: number;
    qualityScore: number;
    issues: string[];
  } {
    const issues: string[] = [];
    let validItems = 0;

    actionItems.forEach((item, index) => {
      let isValid = true;

      // Check required fields
      if (!item.title || item.title.length < 5) {
        issues.push(`Item ${index + 1}: Invalid title`);
        isValid = false;
      }

      if (!item.description || item.description.length < 10) {
        issues.push(`Item ${index + 1}: Invalid description`);
        isValid = false;
      }

      if (!item.priority || !['high', 'medium', 'low'].includes(item.priority)) {
        issues.push(`Item ${index + 1}: Invalid priority`);
        isValid = false;
      }

      if (!item.themeId) {
        issues.push(`Item ${index + 1}: Missing theme ID`);
        isValid = false;
      }

      if (isValid) {
        validItems++;
      }
    });

    const invalidItems = actionItems.length - validItems;
    
    // Quality score based on validity and completeness
    const validityRatio = actionItems.length > 0 ? validItems / actionItems.length : 0;
    const priorityDistribution = this.calculatePriorityDistribution(actionItems);
    const qualityScore = (validityRatio * 0.7) + (priorityDistribution * 0.3);

    return {
      validItems,
      invalidItems,
      qualityScore,
      issues
    };
  }

  private calculatePriorityDistribution(actionItems: ActionItem[]): number {
    if (actionItems.length === 0) return 0;

    const priorityCounts = { high: 0, medium: 0, low: 0 };
    actionItems.forEach(item => {
      priorityCounts[item.priority]++;
    });

    // Ideal distribution: more high priority items
    const total = actionItems.length;
    const highRatio = priorityCounts.high / total;
    const mediumRatio = priorityCounts.medium / total;
    
    return (highRatio * 0.5) + (mediumRatio * 0.3);
  }

  getActionItemSummary(actionItems: ActionItem[]): {
    totalItems: number;
    priorityBreakdown: { [priority: string]: number };
    effortBreakdown: { [effort: string]: number };
    themeDistribution: { [theme: string]: number };
  } {
    const priorityBreakdown = { high: 0, medium: 0, low: 0 };
    const effortBreakdown = { low: 0, medium: 0, high: 0 };
    const themeDistribution: { [theme: string]: number } = {};

    actionItems.forEach(item => {
      priorityBreakdown[item.priority]++;
      effortBreakdown[item.estimatedImpact]++;
      themeDistribution[item.themeId] = (themeDistribution[item.themeId] || 0) + 1;
    });

    return {
      totalItems: actionItems.length,
      priorityBreakdown,
      effortBreakdown,
      themeDistribution
    };
  }
}

export const actionItemGenerationService = new ActionItemGenerationService();
