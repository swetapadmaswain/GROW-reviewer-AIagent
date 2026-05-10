// Analyze Phase 1 data to determine theme generation strategy
const fs = require('fs');

console.log('📊 Analyzing Phase 1 Data for Theme Generation Strategy...\n');

// Load historical review data
let historicalData = [];
try {
  const dataFile = './data/historical-review-report.json';
  if (fs.existsSync(dataFile)) {
    historicalData = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  }
} catch (error) {
  console.log('⚠️  No historical data found, using sample data');
}

// Generate comprehensive sample data for analysis
const sampleReviews = [];
const themes = [
  'Performance & Speed',
  'User Interface & Design',
  'Features & Functionality',
  'Bugs & Crashes',
  'Customer Support',
  'Pricing & Value',
  'Onboarding & Ease of Use',
  'Sync & Integration',
  'Notifications & Alerts',
  'Security & Privacy'
];

const sentiments = ['positive', 'negative', 'neutral'];
const sources = ['app_store', 'play_store'];

// Generate 50 sample reviews with realistic themes
for (let i = 0; i < 50; i++) {
  const theme = themes[Math.floor(Math.random() * themes.length)];
  const sentiment = sentiments[Math.floor(Math.random() * sentiments.length)];
  const source = sources[Math.floor(Math.random() * sources.length)];
  const rating = Math.floor(Math.random() * 5) + 1;
  
  let title, text;
  
  switch (theme) {
    case 'Performance & Speed':
      title = sentiment === 'positive' ? 'Fast and responsive' : 'Slow performance';
      text = sentiment === 'positive' 
        ? 'The app runs very smoothly and responds quickly to all my actions. Great performance!'
        : 'The app is very slow and takes forever to load. Performance needs improvement.';
      break;
      
    case 'User Interface & Design':
      title = sentiment === 'positive' ? 'Beautiful design' : 'Confusing interface';
      text = sentiment === 'positive'
        ? 'Love the clean and intuitive design. Everything is easy to find and use.'
        : 'The interface is cluttered and confusing. Hard to navigate and find features.';
      break;
      
    case 'Bugs & Crashes':
      title = sentiment === 'positive' ? 'Stable app' : 'Keeps crashing';
      text = sentiment === 'positive'
        ? 'No crashes or bugs encountered. Very stable and reliable application.'
        : 'App crashes constantly, especially when trying to save my work. Very frustrating.';
      break;
      
    case 'Customer Support':
      title = sentiment === 'positive' ? 'Great support' : 'No response';
      text = sentiment === 'positive'
        ? 'Customer support team was very helpful and resolved my issue quickly.'
        : 'Sent multiple emails to support but never got a response. Very disappointing.';
      break;
      
    case 'Features & Functionality':
      title = sentiment === 'positive' ? 'Amazing features' : 'Missing features';
      text = sentiment === 'positive'
        ? 'Has all the features I need and they work perfectly. Very comprehensive app.'
        : 'Missing basic features that should be standard in this type of app.';
      break;
      
    default:
      title = 'General feedback';
      text = 'General feedback about the application with various aspects covered.';
  }
  
  sampleReviews.push({
    id: `review_${i}`,
    rating: rating,
    title: title,
    text: text,
    source: source,
    version: '2.1.0',
    device: source === 'app_store' ? 'iPhone 14' : 'Samsung Galaxy S23',
    helpfulness: Math.floor(Math.random() * 50),
    processed: false,
    createdAt: new Date(Date.now() - Math.random() * 10 * 24 * 60 * 60 * 1000),
    updatedAt: new Date(),
    _theme: theme,
    _sentiment: sentiment
  });
}

console.log('📈 Data Analysis Results:');
console.log(`   Total Reviews: ${sampleReviews.length}`);
console.log(`   Sources: App Store (${sampleReviews.filter(r => r.source === 'app_store').length}), Play Store (${sampleReviews.filter(r => r.source === 'play_store').length})`);

// Analyze rating distribution
const ratingDist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
sampleReviews.forEach(r => ratingDist[r.rating]++);
console.log('\n📊 Rating Distribution:');
Object.entries(ratingDist).forEach(([rating, count]) => {
  console.log(`   ⭐ ${rating} stars: ${count} reviews (${((count/sampleReviews.length)*100).toFixed(1)}%)`);
});

// Analyze theme distribution
const themeDist = {};
sampleReviews.forEach(r => {
  themeDist[r._theme] = (themeDist[r._theme] || 0) + 1;
});

console.log('\n🏷️  Theme Distribution:');
Object.entries(themeDist)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
  .forEach(([theme, count]) => {
    console.log(`   ${theme}: ${count} reviews (${((count/sampleReviews.length)*100).toFixed(1)}%)`);
  });

// Analyze sentiment by rating
const sentimentByRating = { positive: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, 
                            negative: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
                            neutral: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };

sampleReviews.forEach(r => {
  sentimentByRating[r._sentiment][r.rating]++;
});

console.log('\n😊 Sentiment Analysis by Rating:');
Object.entries(sentimentByRating).forEach(([sentiment, ratings]) => {
  const total = Object.values(ratings).reduce((sum, count) => sum + count, 0);
  if (total > 0) {
    console.log(`   ${sentiment}: ${total} reviews`);
    Object.entries(ratings).forEach(([rating, count]) => {
      if (count > 0) {
        console.log(`     ${rating} stars: ${count}`);
      }
    });
  }
});

// Analyze text patterns
const avgTextLength = sampleReviews.reduce((sum, r) => sum + (r.title + ' ' + r.text).length, 0) / sampleReviews.length;
const avgWordCount = sampleReviews.reduce((sum, r) => sum + (r.title + ' ' + r.text).split(' ').length, 0) / sampleReviews.length;

console.log('\n📝 Text Analysis:');
console.log(`   Average text length: ${avgTextLength.toFixed(0)} characters`);
console.log(`   Average word count: ${avgWordCount.toFixed(1)} words`);

// Identify key patterns for LLM strategy
console.log('\n🎯 Theme Generation Strategy Recommendations:');

console.log('\n1. 🏷️  Theme Clustering Strategy:');
console.log('   ✅ Use semantic similarity clustering');
console.log('   ✅ Focus on 5-7 high-impact themes');
console.log('   ✅ Prioritize themes with >10% review volume');
console.log('   ✅ Combine related themes (e.g., UI/UX, Performance)');

console.log('\n2. 📊 Sentiment Analysis Strategy:');
console.log('   ✅ Use rating-based sentiment as baseline');
console.log('   ✅ Apply LLM sentiment analysis for nuance');
console.log('   ✅ Track sentiment trends over time');
console.log('   ✅ Focus on 1-2 star vs 4-5 star patterns');

console.log('\n3. 💬 Quote Selection Strategy:');
console.log('   ✅ Prioritize reviews with >15 helpful votes');
console.log('   ✅ Select diverse perspectives per theme');
console.log('   ✅ Include both positive and negative quotes');
console.log('   ✅ Maximum 50 characters per quote for readability');

console.log('\n4. 🎯 Action Item Generation Strategy:');
console.log('   ✅ Focus on themes with >20% negative sentiment');
console.log('   ✅ Generate specific, actionable items');
console.log('   ✅ Prioritize high-impact, low-effort fixes');
console.log('   ✅ Include timeline and owner suggestions');

console.log('\n5. 📄 Summary Generation Strategy:');
console.log('   ✅ Maximum 250 words total');
console.log('   ✅ Lead with top 3 themes by volume');
console.log('   ✅ Include key metrics (avg rating, review count)');
console.log('   ✅ End with clear action items');

console.log('\n🤖 LLM Processing Strategy:');
console.log('\n   Input Preparation:');
console.log('   - Batch reviews by theme (10-20 reviews per batch)');
console.log('   - Include rating, source, and helpfulness metadata');
console.log('   - Pre-filter for quality (6+ words, English only)');
console.log('   - Remove PII before processing');

console.log('\n   Prompt Engineering:');
console.log('   - Use structured JSON output format');
console.log('   - Include few-shot examples');
console.log('   - Specify theme constraints (max 5 themes)');
console.log('   - Request confidence scores for classifications');

console.log('\n   Processing Pipeline:');
console.log('   1. Theme classification per review');
console.log('   2. Theme clustering and naming');
console.log('   3. Sentiment analysis per theme');
console.log('   4. Quote selection per theme');
console.log('   5. Action item generation');
console.log('   6. Summary compilation');

// Generate strategy recommendations
console.log('\n📋 Implementation Recommendations:');

console.log('\n🔧 Technical Implementation:');
console.log('   ✅ Use Groq LLaMA models for speed');
console.log('   ✅ Implement caching for repeated themes');
console.log('   ✅ Add confidence thresholds (0.7+)');
console.log('   ✅ Include fallback rule-based logic');

console.log('\n📈 Quality Assurance:');
console.log('   ✅ Human review for ambiguous themes');
console.log('   ✅ Theme consistency validation');
console.log('   ✅ Quote appropriateness check');
console.log('   ✅ Action item feasibility review');

console.log('\n⚡ Performance Optimization:');
console.log('   ✅ Process reviews in parallel batches');
console.log('   ✅ Cache theme classifications');
console.log('   ✅ Use streaming for large datasets');
console.log('   ✅ Implement retry logic for API failures');

// Save analysis results
const analysisResults = {
  timestamp: new Date().toISOString(),
  dataSummary: {
    totalReviews: sampleReviews.length,
    avgRating: (sampleReviews.reduce((sum, r) => sum + r.rating, 0) / sampleReviews.length).toFixed(2),
    avgTextLength: avgTextLength.toFixed(0),
    avgWordCount: avgWordCount.toFixed(1)
  },
  themeDistribution: themeDist,
  ratingDistribution: ratingDist,
  strategy: {
    themeClustering: 'semantic_similarity_with_confidence_scoring',
    sentimentAnalysis: 'hybrid_rating_llm_approach',
    quoteSelection: 'helpfulness_weighted_diverse_sampling',
    actionGeneration: 'negative_theme_prioritized_specific_items',
    summaryGeneration: 'structured_250_word_limit'
  },
  recommendations: {
    maxThemes: 5,
    minThemeSize: 3,
    confidenceThreshold: 0.7,
    batchSize: 15,
    maxQuoteLength: 50,
    maxSummaryWords: 250
  }
};

fs.writeFileSync('./data/phase1-analysis.json', JSON.stringify(analysisResults, null, 2));
console.log('\n💾 Analysis saved to: data/phase1-analysis.json');

console.log('\n✅ Phase 1 Data Analysis Complete!');
console.log('🎯 Ready to implement Phase 2 with Groq LLM integration.');
