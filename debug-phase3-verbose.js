/**
 * Verbose debug script for Phase 3 Google Docs Integration
 */
require('dotenv').config();

const nodeFetch = require('node-fetch');
const fetch = global.fetch || nodeFetch;

const RAILWAY_MCP_SERVER_URL = process.env.MCP_DOCS_SERVER_URL || process.env.RAILWAY_MCP_SERVER_URL || 'https://mcp-server-production-8800.up.railway.app';
const GOOGLE_DOCS_ID = process.env.GOOGLE_DOCS_ID;

async function debugPhase3() {
  console.log('=== Phase 3 Verbose Debug ===\n');
  console.log('Config:');
  console.log('  Railway MCP URL:', RAILWAY_MCP_SERVER_URL);
  console.log('  Google Docs ID:', GOOGLE_DOCS_ID || '(NOT SET)');
  console.log();

  // Test 1: Root endpoint
  console.log('--- Test 1: Root endpoint ---');
  try {
    const res = await fetch(RAILWAY_MCP_SERVER_URL + '/');
    const text = await res.text();
    console.log('Status:', res.status, res.statusText);
    console.log('Body:', text);
  } catch (err) {
    console.log('Error:', err.message);
  }
  console.log();

  // Test 2: Check available endpoints
  console.log('--- Test 2: Check /health or /tools endpoint ---');
  for (const endpoint of ['/health', '/tools', '/list_tools', '/api']) {
    try {
      const res = await fetch(RAILWAY_MCP_SERVER_URL + endpoint);
      const text = await res.text();
      console.log(`${endpoint} -> ${res.status}: ${text.substring(0, 200)}`);
    } catch (err) {
      console.log(`${endpoint} -> Error: ${err.message}`);
    }
  }
  console.log();

  // Test 3: Append with verbose response
  console.log('--- Test 3: Append to doc (verbose) ---');
  if (!GOOGLE_DOCS_ID) {
    console.log('GOOGLE_DOCS_ID not set, skipping');
  } else {
    try {
      const body = {
        doc_id: GOOGLE_DOCS_ID,
        content: '\n\n---\n\n**Phase 3 Integration Test**\nTimestamp: ' + new Date().toISOString()
      };
      console.log('Request body:', JSON.stringify(body));
      const res = await fetch(RAILWAY_MCP_SERVER_URL + '/append_to_doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const text = await res.text();
      console.log('Status:', res.status, res.statusText);
      console.log('Raw response:', text);
    } catch (err) {
      console.log('Error:', err.message);
    }
  }
  console.log();

  // Test 4: Try with GOOGLE_TOKEN_JSON in header
  console.log('--- Test 4: Append with token in header ---');
  if (!GOOGLE_DOCS_ID) {
    console.log('GOOGLE_DOCS_ID not set, skipping');
  } else {
    try {
      const tokenJson = process.env.GOOGLE_TOKEN_JSON;
      const token = tokenJson ? JSON.parse(tokenJson).token : null;
      console.log('Token available:', !!token);
      
      const body = {
        doc_id: GOOGLE_DOCS_ID,
        content: '\n\n**Phase 3 Auth Test** - ' + new Date().toISOString()
      };
      const headers = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const res = await fetch(RAILWAY_MCP_SERVER_URL + '/append_to_doc', {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });
      const text = await res.text();
      console.log('Status:', res.status, res.statusText);
      console.log('Raw response:', text);
    } catch (err) {
      console.log('Error:', err.message);
    }
  }
  console.log();

  // Test 5: Try MCP protocol format
  console.log('--- Test 5: Try MCP /mcp endpoint ---');
  try {
    const res = await fetch(RAILWAY_MCP_SERVER_URL + '/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {}
      })
    });
    const text = await res.text();
    console.log('Status:', res.status, res.statusText);
    console.log('Response:', text.substring(0, 500));
  } catch (err) {
    console.log('Error:', err.message);
  }

  console.log('\n=== Debug Complete ===');
}

debugPhase3().catch(console.error);
