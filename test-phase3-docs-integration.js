/**
 * Test script for Phase 3: Google Docs Integration
 * This script tests the integration with the Railway MCP server
 */

require('dotenv').config();
// Use ts-node to run TypeScript files directly
const { GoogleDocsService } = require('./src/services/content-generation/GoogleDocsService.ts');
const { DocumentGenerationService } = require('./src/services/content-generation/DocumentGenerationService.ts');

const RAILWAY_MCP_SERVER_URL = process.env.RAILWAY_MCP_SERVER_URL || 'https://mcp-server-production-8800.up.railway.app';
const GOOGLE_DOCS_ID = process.env.GOOGLE_DOCS_ID;

async function testGoogleDocsIntegration() {
  console.log('=== Phase 3: Google Docs Integration Test ===\n');
  
  const config = {
    serverUrl: RAILWAY_MCP_SERVER_URL,
  };

  const googleDocsService = new GoogleDocsService(config);
  const documentGenerationService = new DocumentGenerationService(config);

  // Test 1: Connection Test
  console.log('Test 1: Testing connection to Railway MCP server...');
  try {
    const isConnected = await googleDocsService.testConnection();
    console.log(`Connection status: ${isConnected ? '✅ Connected' : '❌ Failed'}`);
  } catch (error) {
    console.log(`❌ Connection test failed: ${error.message}`);
  }
  console.log();

  // Test 2: Create Document (Mock)
  console.log('Test 2: Creating a document (mock)...');
  try {
    const createResult = await googleDocsService.createDocument('Test Document - Phase 3');
    console.log(`Document creation: ${createResult.success ? '✅ Success' : '❌ Failed'}`);
    if (createResult.success) {
      console.log(`Document ID: ${createResult.documentId}`);
      console.log(`Document URL: ${createResult.documentUrl}`);
    }
  } catch (error) {
    console.log(`❌ Document creation failed: ${error.message}`);
  }
  console.log();

  // Test 3: Append to Document
  console.log('Test 3: Appending content to document...');
  try {
    const testDocId = '1aBcDeFgHiJkLmNoPqRsTuVwXyZ'; // Replace with actual doc ID
    const content = 'This is a test content appended from Phase 3 integration test.';
    const appendResult = await googleDocsService.appendToDocument(testDocId, content);
    console.log(`Append operation: ${appendResult.success ? '✅ Success' : '❌ Failed'}`);
    if (!appendResult.success) {
      console.log(`Error: ${appendResult.error}`);
    }
  } catch (error) {
    console.log(`❌ Append operation failed: ${error.message}`);
  }
  console.log();

  // Test 4: Generate Weekly Pulse Document
  console.log('Test 4: Generating weekly pulse document...');
  try {
    const pulseData = {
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
        {
          text: 'Love the new design!',
          theme: 'Great UI',
          rating: 5,
          sentiment: 'positive',
        },
      ],
      actionItems: [
        {
          title: 'Optimize performance',
          description: 'Investigate and fix performance bottlenecks',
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

    const pulseResult = await googleDocsService.generateWeeklyPulseDocument(pulseData);
    console.log(`Weekly pulse generation: ${pulseResult.success ? '✅ Success' : '❌ Failed'}`);
    if (pulseResult.success) {
      console.log(`Document ID: ${pulseResult.documentId}`);
      console.log(`Document URL: ${pulseResult.documentUrl}`);
    } else {
      console.log(`Error: ${pulseResult.error}`);
    }
  } catch (error) {
    console.log(`❌ Weekly pulse generation failed: ${error.message}`);
  }
  console.log();

  // Test 5: Share Document (Mock)
  console.log('Test 5: Sharing document (mock)...');
  try {
    const shareResult = await googleDocsService.shareDocument(
      'test-doc-id',
      ['test@example.com'],
      'reader'
    );
    console.log(`Share operation: ${shareResult.success ? '✅ Success' : '❌ Failed'}`);
  } catch (error) {
    console.log(`❌ Share operation failed: ${error.message}`);
  }
  console.log();

  console.log('=== Phase 3 Integration Test Complete ===');
}

// Run the test
testGoogleDocsIntegration().catch(console.error);
