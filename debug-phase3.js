/**
 * Debug script for Phase 3: Google Docs Integration
 * This script gets detailed error information from the Railway MCP server
 */

require('dotenv').config();

const RAILWAY_MCP_SERVER_URL = process.env.RAILWAY_MCP_SERVER_URL || 'https://mcp-server-production-8800.up.railway.app';
const GOOGLE_DOCS_ID = process.env.GOOGLE_DOCS_ID || '';

async function debugAppendOperation() {
  console.log('=== Debug Phase 3: Google Docs Append Operation ===\n');
  
  console.log('Configuration:');
  console.log(`Server URL: ${RAILWAY_MCP_SERVER_URL}`);
  console.log(`Google Docs ID: ${GOOGLE_DOCS_ID}`);
  console.log();

  // Test append with detailed error logging
  console.log('Testing append operation with detailed error logging...');
  if (GOOGLE_DOCS_ID) {
    try {
      const content = 'Test content from debug script - ' + new Date().toISOString();
      
      console.log('Request payload:');
      console.log(JSON.stringify({
        doc_id: GOOGLE_DOCS_ID,
        content: content
      }, null, 2));
      console.log();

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
      
      console.log('Response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));
      console.log();

      const text = await response.text();
      console.log('Response body (raw):', text);
      console.log();

      try {
        const data = JSON.parse(text);
        console.log('Response body (parsed):');
        console.log(JSON.stringify(data, null, 2));
      } catch (e) {
        console.log('Response is not valid JSON');
      }
      
    } catch (error) {
      console.log('❌ Append operation failed with exception:');
      console.log('Error name:', error.name);
      console.log('Error message:', error.message);
      console.log('Error stack:', error.stack);
    }
  } else {
    console.log('⚠️ Skipping test - GOOGLE_DOCS_ID not set in .env file');
  }
  
  console.log('\n=== Debug Complete ===');
}

// Run the debug
debugAppendOperation().catch(console.error);
