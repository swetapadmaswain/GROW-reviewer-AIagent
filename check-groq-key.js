// Simple script to check Groq API key setup without dependencies
console.log('🔍 Checking Groq API Key Setup...\n');

// Read .env file manually
const fs = require('fs');
let envContent = '';

try {
  envContent = fs.readFileSync('.env', 'utf8');
  console.log('✅ .env file found and read successfully');
} catch (error) {
  console.log('❌ Error reading .env file:', error.message);
  process.exit(1);
}

// Parse environment variables
const envVars = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...valueParts] = trimmed.split('=');
    if (key && valueParts.length > 0) {
      envVars[key.trim()] = valueParts.join('=').trim();
    }
  }
});

// Check Groq configuration
console.log('📋 Groq Configuration Check:');
console.log(`   GROQ_API_KEY: ${envVars.GROQ_API_KEY ? '✅ Set' : '❌ Not set'}`);
console.log(`   GROQ_MODEL: ${envVars.GROQ_MODEL || '❌ Not set'}`);
console.log(`   GROQ_BASE_URL: ${envVars.GROQ_BASE_URL || '❌ Not set'}`);
console.log(`   GROQ_MAX_TOKENS: ${envVars.GROQ_MAX_TOKENS || '❌ Not set'}`);
console.log(`   GROQ_TEMPERATURE: ${envVars.GROQ_TEMPERATURE || '❌ Not set'}`);

const apiKey = envVars.GROQ_API_KEY;

if (!apiKey) {
  console.log('\n❌ Groq API key is not set in .env file');
  console.log('Please add your API key to .env file:');
  console.log('GROQ_API_KEY=gsk_your_actual_api_key_here');
  process.exit(1);
}

// Validate API key format
if (apiKey.startsWith('your_groq_api_key_here')) {
  console.log('\n⚠️  Warning: API key appears to be placeholder');
  console.log('Please replace with your actual Groq API key');
  process.exit(1);
}

if (!apiKey.startsWith('gsk_')) {
  console.log('\n⚠️  Warning: API key should start with "gsk_"');
  console.log('Current format may be invalid');
} else {
  console.log('\n✅ API key format appears correct (starts with "gsk_")');
}

// Test API connection
async function testConnection() {
  console.log('\n🌐 Testing Groq API Connection...');
  
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: envVars.GROQ_MODEL || 'llama3-8b-8192',
        messages: [
          {
            role: 'user',
            content: 'Hello, respond with just "OK" to test connection'
          }
        ],
        max_tokens: 10
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const content = data.choices[0]?.message?.content || '';
      
      console.log('✅ Groq API Connection Successful!');
      console.log(`   Model: ${envVars.GROQ_MODEL || 'llama3-8b-8192'}`);
      console.log(`   Response: "${content}"`);
      console.log(`   Tokens Used: ${data.usage?.total_tokens || 0}`);
      
      return true;
    } else {
      const status = response.status;
      const errorText = await response.text();
      
      console.log(`❌ Groq API Connection Failed: ${status}`);
      console.log(`   Error: ${errorText}`);
      
      if (status === 401) {
        console.log('   🔑 Authentication error - API key may be invalid');
        console.log('   Please check your API key is valid and active');
      } else if (status === 429) {
        console.log('   ⏱️  Rate limit or quota exceeded');
        console.log('   Please check your API quota and billing');
      } else if (status === 400) {
        console.log('   📝 Bad request - check model configuration');
      }
      
      return false;
    }
  } catch (error) {
    console.log('❌ Network Error:', error.message);
    console.log('   Please check internet connection');
    return false;
  }
}

// Check rate limiting configuration
function checkRateLimitConfig() {
  console.log('\n⚙️  Rate Limiting Configuration:');
  console.log(`   Max Tokens Per Request: ${envVars.GROQ_MAX_TOKENS || 4096}`);
  console.log(`   Temperature: ${envVars.GROQ_TEMPERATURE || 0.3}`);
  console.log(`   Batch Size: ${envVars.BATCH_SIZE || 15}`);
  console.log(`   Max Themes: ${envVars.MAX_THEMES || 5}`);
  
  console.log('\n📊 Groq Rate Limits:');
  console.log('   Requests: 30/minute, 1000/day');
  console.log('   Tokens: 12K/minute, 100K/day');
}

// Main execution
async function main() {
  checkRateLimitConfig();
  
  const connectionSuccess = await testConnection();
  
  if (connectionSuccess) {
    console.log('\n🎉 Groq API setup is complete and working!');
    console.log('\n📝 Ready for Phase 2 Processing:');
    console.log('   ✅ API key configured');
    console.log('   ✅ Connection verified');
    console.log('   ✅ Rate limits understood');
    console.log('   ✅ Model ready');
    
    console.log('\n🚀 Next Steps:');
    console.log('   1. Run: node test-optimized-phase2.js');
    console.log('   2. Test with real review data');
    console.log('   3. Monitor rate limiting');
    console.log('   4. Deploy to production');
  } else {
    console.log('\n❌ Please fix API connection issues');
    console.log('\n🔧 Troubleshooting Steps:');
    console.log('   1. Verify API key is correct and active');
    console.log('   2. Check billing status at console.groq.com');
    console.log('   3. Ensure internet connectivity');
    console.log('   4. Try regenerating API key');
    console.log('   5. Contact Groq support if needed');
  }
}

main().catch(console.error);
