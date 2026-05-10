import { Review, Theme } from '../../types/index.js';
import { logger } from '../../utils/logger.js';

export interface ClusterConfig {
  minClusterSize: number;
  maxClusters: number;
  similarityThreshold: number;
  confidenceThreshold: number;
}

export interface ClusterResult {
  themes: Theme[];
  unclusteredReviews: Review[];
  metrics: {
    totalReviews: number;
    clusteredReviews: number;
    clustersFound: number;
    averageClusterSize: number;
    qualityScore: number;
  };
}

export interface SimilarityScore {
  score: number;
  reason: string;
}

export class ThemeClusteringService {
  private config: ClusterConfig;
  
  constructor(config?: Partial<ClusterConfig>) {
    this.config = {
      minClusterSize: 3,
      maxClusters: 5,
      similarityThreshold: 0.7,
      confidenceThreshold: 0.7,
      ...config
    };
  }

  async clusterReviews(reviews: Review[]): Promise<ClusterResult> {
    const startTime = Date.now();
    logger.info('Starting theme clustering', {
      totalReviews: reviews.length,
      config: this.config
    });

    try {
      // Step 1: Extract features from reviews
      const features = await this.extractFeatures(reviews);
      
      // Step 2: Calculate similarity matrix
      const similarityMatrix = this.calculateSimilarityMatrix(features);
      
      // Step 3: Perform clustering
      const clusters = this.performClustering(similarityMatrix, reviews);
      
      // Step 4: Generate themes from clusters
      const themes = await this.generateThemesFromClusters(clusters, features);
      
      // Step 5: Apply priority scoring
      const scoredThemes = this.applyPriorityScoring(themes);
      
      // Step 6: Filter and validate themes
      const validatedThemes = this.validateAndFilterThemes(scoredThemes);
      
      const unclusteredReviews = this.getUnclusteredReviews(reviews, validatedThemes);
      
      const processingTime = Date.now() - startTime;
      const metrics = this.calculateMetrics(reviews, validatedThemes, processingTime);
      
      logger.info('Theme clustering completed', {
        processingTime,
        themesFound: validatedThemes.length,
        clusteredReviews: metrics.clusteredReviews,
        qualityScore: metrics.qualityScore
      });

      return {
        themes: validatedThemes,
        unclusteredReviews,
        metrics
      };

    } catch (error) {
      logger.error('Theme clustering failed', error);
      throw error;
    }
  }

  private async extractFeatures(reviews: Review[]): Promise<Map<string, any[]>> {
    const features = new Map<string, any[]>();
    
    for (const review of reviews) {
      const reviewId = review.id;
      const featureVector = await this.extractReviewFeatures(review);
      features.set(reviewId, featureVector);
    }
    
    logger.debug('Feature extraction completed', {
      totalFeatures: features.size
    });
    
    return features;
  }

  private async extractReviewFeatures(review: Review): Promise<any[]> {
    const text = `${review.title} ${review.text}`.toLowerCase();
    
    // Extract keywords and phrases
    const keywords = this.extractKeywords(text);
    
    // Extract sentiment indicators
    const sentimentFeatures = this.extractSentimentFeatures(text, review.rating);
    
    // Extract technical features
    const technicalFeatures = this.extractTechnicalFeatures(text);
    
    // Extract category features
    const categoryFeatures = this.extractCategoryFeatures(text);
    
    return [
      ...keywords,
      ...sentimentFeatures,
      ...technicalFeatures,
      ...categoryFeatures
    ];
  }

  private extractKeywords(text: string): string[] {
    const commonWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 
      'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 
      'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
      'i', 'you', 'he', 'she', 'it', 'they', 'we', 'me', 'him', 'her', 'us', 'them'
    ]);
    
    const words = text.split(/\s+/).filter(word => 
      word.length > 2 && !commonWords.has(word) && /^[a-z]+$/.test(word)
    );
    
    // Extract bigrams and trigrams
    const ngrams: string[] = [];
    for (let i = 0; i < words.length - 1; i++) {
      ngrams.push(words[i] + ' ' + words[i + 1]); // bigram
      if (i < words.length - 2) {
        ngrams.push(words[i] + ' ' + words[i + 1] + ' ' + words[i + 2]); // trigram
      }
    }
    
    return [...words, ...ngrams];
  }

  private extractSentimentFeatures(text: string, rating: number): string[] {
    const positiveWords = ['good', 'great', 'excellent', 'amazing', 'love', 'perfect', 'awesome', 'fantastic'];
    const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'worst', 'horrible', 'disappointed', 'frustrated'];
    
    const features: string[] = [];
    
    positiveWords.forEach(word => {
      if (text.includes(word)) features.push(`pos_${word}`);
    });
    
    negativeWords.forEach(word => {
      if (text.includes(word)) features.push(`neg_${word}`);
    });
    
    // Rating-based sentiment
    if (rating <= 2) features.push('rating_negative');
    else if (rating >= 4) features.push('rating_positive');
    else features.push('rating_neutral');
    
    return features;
  }

  private extractTechnicalFeatures(text: string): string[] {
    const technicalKeywords = {
      'performance': ['slow', 'fast', 'lag', 'crash', 'freeze', 'performance', 'speed', 'responsive'],
      'ui': ['interface', 'design', 'layout', 'navigation', 'menu', 'button', 'screen'],
      'features': ['feature', 'functionality', 'option', 'setting', 'capability', 'tool'],
      'bugs': ['bug', 'error', 'issue', 'problem', 'glitch', 'broken', 'not working'],
      'support': ['support', 'help', 'service', 'contact', 'response', 'ticket']
    };
    
    const features: string[] = [];
    
    Object.entries(technicalKeywords).forEach(([category, keywords]) => {
      keywords.forEach(keyword => {
        if (text.includes(keyword)) features.push(`tech_${category}_${keyword}`);
      });
    });
    
    return features;
  }

  private extractCategoryFeatures(text: string): string[] {
    const categories = {
      'app_store': ['app store', 'ios', 'iphone', 'ipad', 'apple'],
      'play_store': ['play store', 'android', 'google', 'samsung', 'pixel'],
      'pricing': ['price', 'cost', 'free', 'paid', 'subscription', 'money'],
      'sync': ['sync', 'backup', 'cloud', 'device', 'data'],
      'notifications': ['notification', 'alert', 'reminder', 'push', 'message']
    };
    
    const features: string[] = [];
    
    Object.entries(categories).forEach(([category, keywords]) => {
      keywords.forEach(keyword => {
        if (text.includes(keyword)) features.push(`cat_${category}`);
      });
    });
    
    return features;
  }

  private calculateSimilarityMatrix(features: Map<string, any[]>): Map<string, Map<string, SimilarityScore>> {
    const matrix = new Map<string, Map<string, SimilarityScore>>();
    const reviewIds = Array.from(features.keys());
    
    logger.debug('Calculating similarity matrix', {
      totalReviews: reviewIds.length
    });
    
    for (let i = 0; i < reviewIds.length; i++) {
      const row = new Map<string, SimilarityScore>();
      const reviewId1 = reviewIds[i];
      const features1 = features.get(reviewId1)!;
      
      for (let j = i; j < reviewIds.length; j++) {
        const reviewId2 = reviewIds[j];
        const features2 = features.get(reviewId2)!;
        
        const similarity = this.calculateSimilarity(features1, features2);
        row.set(reviewId2, similarity);
        
        if (i !== j) {
          // Also set the reverse relationship
          if (!matrix.has(reviewId2)) {
            matrix.set(reviewId2, new Map<string, SimilarityScore>());
          }
          matrix.get(reviewId2)!.set(reviewId1, similarity);
        }
      }
      
      matrix.set(reviewId1, row);
    }
    
    return matrix;
  }

  private calculateSimilarity(features1: any[], features2: any[]): SimilarityScore {
    const set1 = new Set(features1);
    const set2 = new Set(features2);
    
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    
    // Jaccard similarity
    const jaccardScore = intersection.size / union.size;
    
    // Cosine similarity (simplified)
    const commonFeatures = intersection.size;
    const totalFeatures = Math.sqrt(set1.size * set2.size);
    const cosineScore = totalFeatures > 0 ? commonFeatures / totalFeatures : 0;
    
    // Combined score
    const combinedScore = (jaccardScore * 0.6) + (cosineScore * 0.4);
    
    let reason = 'Low similarity';
    if (combinedScore > 0.8) reason = 'Very high similarity';
    else if (combinedScore > 0.6) reason = 'High similarity';
    else if (combinedScore > 0.4) reason = 'Medium similarity';
    else if (combinedScore > 0.2) reason = 'Low similarity';
    
    return {
      score: combinedScore,
      reason
    };
  }

  private performClustering(similarityMatrix: Map<string, Map<string, SimilarityScore>>, reviews: Review[]): Map<string, string[]> {
    const clusters = new Map<string, string[]>();
    const visited = new Set<string>();
    const reviewIds = reviews.map(r => r.id);
    
    logger.debug('Performing clustering', {
      threshold: this.config.similarityThreshold
    });
    
    for (const reviewId of reviewIds) {
      if (visited.has(reviewId)) continue;
      
      const cluster = this.growCluster(reviewId, similarityMatrix, visited);
      
      if (cluster.length >= this.config.minClusterSize) {
        const clusterId = `cluster_${clusters.size + 1}`;
        clusters.set(clusterId, cluster);
        
        cluster.forEach(id => visited.add(id));
        
        logger.debug('Cluster formed', {
          clusterId,
          size: cluster.length,
          threshold: this.config.similarityThreshold
        });
      }
    }
    
    // Limit number of clusters
    if (clusters.size > this.config.maxClusters) {
      const sortedClusters = Array.from(clusters.entries())
        .sort(([, a], [, b]) => b.length - a.length)
        .slice(0, this.config.maxClusters);
      
      clusters.clear();
      sortedClusters.forEach(([id, cluster]) => clusters.set(id, cluster));
    }
    
    return clusters;
  }

  private growCluster(seedId: string, similarityMatrix: Map<string, Map<string, SimilarityScore>>, visited: Set<string>): string[] {
    const cluster = [seedId];
    const toVisit = [seedId];
    
    while (toVisit.length > 0) {
      const currentId = toVisit.pop()!;
      
      const similarities = similarityMatrix.get(currentId);
      if (!similarities) continue;
      
      for (const [neighborId, similarity] of similarities) {
        if (visited.has(neighborId) || similarity.score < this.config.similarityThreshold) {
          continue;
        }
        
        if (!cluster.includes(neighborId)) {
          cluster.push(neighborId);
          toVisit.push(neighborId);
        }
      }
    }
    
    return cluster;
  }

  private async generateThemesFromClusters(clusters: Map<string, string[]>, features: Map<string, any[]>): Promise<Theme[]> {
    const themes: Theme[] = [];
    
    for (const [clusterId, reviewIds] of clusters) {
      const clusterFeatures = reviewIds.flatMap(id => features.get(id) || []);
      const themeName = await this.generateThemeName(clusterFeatures, reviewIds);
      const themeDescription = await this.generateThemeDescription(clusterFeatures, reviewIds);
      
      const theme: Theme = {
        id: clusterId,
        name: themeName,
        description: themeDescription,
        keywords: this.extractTopKeywords(clusterFeatures),
        reviews: [], // Will be populated by caller
        sentiment: 'neutral', // Will be calculated later
        priority: 0, // Will be calculated later
        confidence: this.calculateClusterConfidence(clusterFeatures),
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      themes.push(theme);
    }
    
    return themes;
  }

  private async generateThemeName(features: any[], reviewIds: string[]): Promise<string> {
    // Count feature frequencies
    const featureCounts = new Map<string, number>();
    
    features.forEach(feature => {
      const count = featureCounts.get(feature) || 0;
      featureCounts.set(feature, count + 1);
    });
    
    // Find most relevant features
    const sortedFeatures = Array.from(featureCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([feature]) => feature);
    
    // Generate theme name based on top features
    const categoryFeatures = sortedFeatures.filter(f => f.startsWith('tech_'));
    const sentimentFeatures = sortedFeatures.filter(f => f.startsWith('rating_'));
    
    let themeName = 'General Feedback';
    
    if (categoryFeatures.length > 0) {
      const category = categoryFeatures[0].replace('tech_', '').split('_')[0];
      themeName = this.formatThemeName(category);
    }
    
    // Add sentiment qualifier if strong
    if (sentimentFeatures.length > 0) {
      const sentiment = sentimentFeatures[0].replace('rating_', '');
      if (sentiment === 'negative') {
        themeName = `Issues with ${themeName}`;
      } else if (sentiment === 'positive') {
        themeName = `Praise for ${themeName}`;
      }
    }
    
    return themeName;
  }

  private formatThemeName(category: string): string {
    const nameMap: { [key: string]: string } = {
      'performance': 'Performance & Speed',
      'ui': 'User Interface & Design',
      'features': 'Features & Functionality',
      'bugs': 'Bugs & Crashes',
      'support': 'Customer Support',
      'pricing': 'Pricing & Value',
      'sync': 'Sync & Integration',
      'notifications': 'Notifications & Alerts'
    };
    
    return nameMap[category] || category.charAt(0).toUpperCase() + category.slice(1);
  }

  private async generateThemeDescription(features: any[], reviewIds: string[]): Promise<string> {
    const categoryFeatures = features.filter(f => f.startsWith('tech_'));
    const mainCategory = this.getMainCategory(categoryFeatures);
    
    const descriptions: { [key: string]: string } = {
      'performance': 'Issues related to app performance, loading times, responsiveness, and overall speed',
      'ui': 'Feedback about user interface design, layout, navigation, and visual elements',
      'features': 'Comments about app features, functionality, capabilities, and available options',
      'bugs': 'Reports of technical issues, crashes, errors, and system problems',
      'support': 'Feedback regarding customer service, help desk, and support experience',
      'pricing': 'Opinions about pricing, subscription costs, value for money, and billing',
      'sync': 'Issues with data synchronization, backup, cross-device functionality',
      'notifications': 'Feedback about alert systems, push notifications, and messaging'
    };
    
    return descriptions[mainCategory] || 'General user feedback and comments';
  }

  private getMainCategory(categoryFeatures: string[]): string {
    const categoryCount = new Map<string, number>();
    
    categoryFeatures.forEach(feature => {
      const category = feature.replace('tech_', '').split('_')[0];
      const count = categoryCount.get(category) || 0;
      categoryCount.set(category, count + 1);
    });
    
    const sorted = Array.from(categoryCount.entries())
      .sort((a, b) => b[1] - a[1]);
    
    return sorted.length > 0 ? sorted[0][0] : 'general';
  }

  private extractTopKeywords(features: any[]): string[] {
    const keywordCounts = new Map<string, number>();
    
    features.forEach(feature => {
      if (!feature.includes('_') && feature.length > 3) {
        const count = keywordCounts.get(feature) || 0;
        keywordCounts.set(feature, count + 1);
      }
    });
    
    return Array.from(keywordCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([keyword]) => keyword);
  }

  private calculateClusterConfidence(features: any[]): number {
    const uniqueFeatures = new Set(features).size;
    const totalFeatures = features.length;
    
    // Confidence based on feature diversity and consistency
    const diversityScore = Math.min(uniqueFeatures / 20, 1); // Normalize to 0-1
    const consistencyScore = totalFeatures > 0 ? uniqueFeatures / totalFeatures : 0;
    
    return (diversityScore * 0.6) + (consistencyScore * 0.4);
  }

  private applyPriorityScoring(themes: Theme[]): Theme[] {
    return themes.map(theme => {
      const reviewCount = theme.reviews.length;
      const avgRating = reviewCount > 0 
        ? theme.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount 
        : 0;
      
      // Priority calculation
      let priority = (reviewCount * 0.4) + (theme.confidence * 0.3) + (avgRating * 0.2);
      
      // Boost negative themes
      if (theme.sentiment === 'negative') {
        priority *= 1.5;
      }
      
      return {
        ...theme,
        priority: Math.min(priority, 100)
      };
    });
  }

  private validateAndFilterThemes(themes: Theme[]): Theme[] {
    return themes.filter(theme => {
      // Minimum cluster size
      if (theme.reviews.length < this.config.minClusterSize) {
        logger.debug('Theme filtered: too few reviews', {
          themeId: theme.id,
          reviewCount: theme.reviews.length,
          minRequired: this.config.minClusterSize
        });
        return false;
      }
      
      // Minimum confidence
      if (theme.confidence < this.config.confidenceThreshold) {
        logger.debug('Theme filtered: low confidence', {
          themeId: theme.id,
          confidence: theme.confidence,
          minRequired: this.config.confidenceThreshold
        });
        return false;
      }
      
      // Valid theme name
      if (!theme.name || theme.name.length < 3) {
        logger.debug('Theme filtered: invalid name', {
          themeId: theme.id,
          name: theme.name
        });
        return false;
      }
      
      return true;
    });
  }

  private getUnclusteredReviews(allReviews: Review[], themes: Theme[]): Review[] {
    const clusteredReviewIds = new Set<string>();
    
    themes.forEach(theme => {
      theme.reviews.forEach(review => {
        clusteredReviewIds.add(review.id);
      });
    });
    
    return allReviews.filter(review => !clusteredReviewIds.has(review.id));
  }

  private calculateMetrics(reviews: Review[], themes: Theme[], processingTime: number): ClusterResult['metrics'] {
    const totalReviews = reviews.length;
    const clusteredReviews = themes.reduce((sum, theme) => sum + theme.reviews.length, 0);
    const clustersFound = themes.length;
    const averageClusterSize = clustersFound > 0 ? clusteredReviews / clustersFound : 0;
    
    // Quality score based on coverage and cluster quality
    const coverageScore = clusteredReviews / totalReviews;
    const avgConfidence = themes.reduce((sum, theme) => sum + theme.confidence, 0) / themes.length;
    const qualityScore = (coverageScore * 0.6) + (avgConfidence * 0.4);
    
    return {
      totalReviews,
      clusteredReviews,
      clustersFound,
      averageClusterSize,
      qualityScore
    };
  }
}

export const themeClusteringService = new ThemeClusteringService();
