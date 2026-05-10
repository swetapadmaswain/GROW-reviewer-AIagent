// Test script to verify Groq API key setup and connection
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

console.log('🔍 Testing Groq API Key Setup...\n');

// Check if API key is loaded
const groqApiKey = process.env.GROQ_API_KEY;
const groqModel = process.env.GROQ_MODEL;
const groqBaseUrl = process.env.GROQ_BASE_URL;

console.log('📋 Environment Variables Check:');
console.log(`   GROQ_API_KEY: ${groqApiKey ? '✅ Set' : '❌ Not set'}`);
console.log(`   GROQ_MODEL: ${groqModel || '❌ Not set'}`);
console.log(`   GROQ_BASE_URL: ${groqBaseUrl || '❌ Not set'}`);

if (!groqApiKey) {
  console.log('\n❌ Groq API key is not set in .env file');
  console.log('Please add your API key to the .env file:');
  console.log('GROQ_API_KEY=gsk_your_actual_api_key_here');
  process.exit(1);
}

// Validate API key format
if (!groqApiKey.startsWith('gsk_')) {
  console.log('\n⚠️  Warning: API key should start with "gsk_"');
  console.log('Please verify your API key is correct');
}

// Test API connection
async function testGroqConnection() {
  console.log('\n🌐 Testing Groq API Connection...');
  
  try {
    const response = await fetch(`${groqBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: groqModel,
        messages: [
          {
            role: 'user',
            content: 'Hello, can you respond with just "OK" to test the connection?'
          }
        ],
        max_tokens: 10
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const content = data.choices[0]?.message?.content || '';
      
      console.log('✅ Groq API Connection Successful!');
      console.log(`   Model: ${groqModel}`);
      console.log(`   Response: "${content}"`);
      console.log(`   Tokens Used: ${data.usage?.totalTokens || 0}`);
      
      return true;
    } else {
      const errorText = await response.text();
      console.log(`❌ Groq API Connection Failed: ${response.status}`);
      console.log(`   Error: ${errorText}`);
      
      if (response.status === 401) {
        console.log('   🔑 This appears to be an authentication error');
        console.log('   Please check your API key is valid and active');
      } else if (response.status === 429) {
        console.log('   ⏱️  Rate limit reached or quota exceeded');
        console.log('   Please check your API quota and billing status');
      }
      
      return false;
    }
  } catch (error) {
    console.log('❌ Network Error:', error.message);
    console.log('   Please check your internet connection');
    return false;
  }
}

// Test rate limiting configuration
function testRateLimitConfig() {
  console.log('\n⚙️  Rate Limiting Configuration:');
  console.log(`   Max Tokens Per Request: ${process.env.GROQ_MAX_TOKENS || 4096}`);
  console.log(`   Temperature: ${process.env.GROQ_TEMPERATURE || 0.3}`);
  console.log(`   Batch Size: ${process.env.BATCH_SIZE || 15}`);
  console.log(`   Max Themes: ${process.env.MAX_THEMES || 5}`);
  
  const limits = {
    requestsPerMinute: 30,
    requestsPerDay: 1000,
    tokensPerMinute: 12000,
    tokensPerDay: 100000
  };
  
  console.log('\n📊 Groq Rate Limits:');
  console.log(`   Requests: ${limits.requestsPerMinute}/minute, ${limits.requestsPerDay}/day`);
  console.log(`   Tokens: ${limits.tokensPerMinute}/minute, ${limits.tokensPerDay}/day`);
}

// Main test execution
async function main() {
  testRateLimitConfig();
  
  const connectionSuccess = await testGroqConnection();
  
  if (connectionSuccess) {
    console.log('\n🎉 Groq API setup is complete and working!');
    console.log('\n📝 Next Steps:');
    console.log('   1. Run Phase 2 processing: node test-optimized-phase2.js');
    console.log('   2. Test theme classification with real data');
    console.log('   3. Monitor rate limiting and token usage');
    console.log('   4. Implement production pipeline');
  } else {
    console.log('\n❌ Please fix the API connection issues before proceeding');
    console.log('   Common solutions:');
    console.log('   1. Verify API key is correct and active');
    console.log('   2. Check billing status on Groq console');
    console.log('   3. Ensure internet connectivity');
    console.log('   4. Try regenerating API key');
  }
}

main().catch(console.error);
