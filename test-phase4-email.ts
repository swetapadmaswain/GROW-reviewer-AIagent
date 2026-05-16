/**
 * Test script for Phase 4: Email Integration
 */

import 'dotenv/config';
import { EmailAutomationService } from './src/services/email/EmailAutomationService';
import { WeeklyPulseModel } from './src/models/WeeklyPulse';
import { ThemeModel } from './src/models/Theme';

const RAILWAY_MCP_SERVER_URL = process.env.MCP_EMAIL_SERVER_URL || 'https://mcp-server-production-8800.up.railway.app';
const EMAIL_RECIPIENT = process.env.EMAIL_RECIPIENT || 'test@example.com';

async function testEmailIntegration() {
  console.log('=== Phase 4: Email Integration Test ===\n');
  
  console.log('Config:');
  console.log('  Server URL:', RAILWAY_MCP_SERVER_URL);
  console.log('  Recipient:', EMAIL_RECIPIENT);
  console.log();

  const automationService = new EmailAutomationService({
    serverUrl: RAILWAY_MCP_SERVER_URL,
    defaultRecipient: EMAIL_RECIPIENT
  });

  // Create mock WeeklyPulseModel using type assertion
  const pulse = {
    formatWeekRange: () => 'Jan 1 - Jan 7, 2024',
    topThemes: [
      {
        id: 't1',
        name: 'Performance Issues',
        description: 'Users experiencing slow app performance',
        sentiment: 'negative',
        reviews: ['123', '124']
      },
      {
        id: 't2',
        name: 'Great UI',
        description: 'Users love the new interface',
        sentiment: 'positive',
        reviews: ['125']
      }
    ],
    actionItems: [
      {
        description: 'Optimize performance: Investigate and fix performance bottlenecks',
        priority: 'high',
        themeId: 't1'
      }
    ]
  } as unknown as WeeklyPulseModel;

  console.log('Test 1: Drafting Weekly Pulse Email...');
  try {
    const result = await automationService.draftWeeklyPulseEmail(pulse);
    console.log(`Email drafting: ${result.success ? '✅ Success' : '❌ Failed'}`);
    if (result.success) {
      console.log(`Draft ID: ${result.draftId}`);
    } else {
      console.log(`Error: ${result.error}`);
    }
  } catch (error) {
    console.log(`❌ Email drafting failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  
  console.log('\n=== Phase 4 Integration Test Complete ===');
}

testEmailIntegration().catch(console.error);
