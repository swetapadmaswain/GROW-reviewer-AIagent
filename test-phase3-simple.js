/**
 * Simple test script for Phase 3: Google Docs Integration
 * This script directly tests the Railway MCP server endpoints
 */

require('dotenv').config();

// Use built-in fetch for Node.js 18+ or fallback to node-fetch
let fetch;
try {
  fetch = global.fetch;
} catch (e) {
  fetch = require('node-fetch');
}

const RAILWAY_MCP_SERVER_URL = process.env.RAILWAY_MCP_SERVER_URL || 'https://mcp-server-production-8800.up.railway.app';
const GOOGLE_DOCS_ID = process.env.GOOGLE_DOCS_ID || '';

async function testGoogleDocsIntegration() {
  console.log('=== Phase 3: Google Docs Integration Test ===\n');
  
  // Test 1: Connection Test
  console.log('Test 1: Testing connection to Railway MCP server...');
  try {
    const response = await fetch(`${RAILWAY_MCP_SERVER_URL}/`);
    const data = await response.json();
    console.log(`Connection status: ✅ Connected`);
    console.log(`Server response: ${data.message}`);
  } catch (error) {
    console.log(`❌ Connection test failed: ${error.message}`);
  }
  console.log();

  // Test 2: Append to Document
  console.log('Test 2: Appending content to document...');
  if (GOOGLE_DOCS_ID) {
    try {
      const content = '\n\n---\n\n**Test from Phase 3 Integration Test**\n\nThis is a test content appended from Phase 3 integration test on ' + new Date().toISOString() + '.';
      
      const response = await fetch(`${RAILWAY_MCP_SERVER_URL}/append_to_doc`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          doc_id: GOOGLE_DOCS_ID,
          content: content
        })
      });
      
      const data = await response.json();
      
      if (response.ok && data.status === 'success') {
        console.log(`Append operation: ✅ Success`);
        console.log(`Message: ${data.message}`);
        if (data.document_id) {
          console.log(`Document ID: ${data.document_id}`);
        }
      } else {
        console.log(`Append operation: ❌ Failed`);
        console.log(`Error: ${data.message || data.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.log(`❌ Append operation failed: ${error.message}`);
    }
  } else {
    console.log('⚠️ Skipping test - GOOGLE_DOCS_ID not set in .env file');
  }
  console.log();

  console.log('=== Phase 3 Integration Test Complete ===');
  console.log('\nNote: This test directly calls the Railway MCP server endpoints.');
  console.log('The Railway server handles Google Docs authentication internally.');
}

// Run the test
testGoogleDocsIntegration().catch(console.error);
