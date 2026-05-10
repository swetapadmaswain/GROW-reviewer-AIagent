import dotenv from 'dotenv';
import { databaseManager } from './utils/database.js';
import { logger } from './utils/logger.js';
import { ReviewDataMCPServer } from './mcp/review-server/index.js';

// Load environment variables
dotenv.config();

async function main(): Promise<void> {
  try {
    logger.info('Starting AI Review Agent');

    // Initialize database
    await databaseManager.initialize();
    logger.info('Database initialized');

    // Start MCP servers
    const reviewServer = new ReviewDataMCPServer();
    
    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('Received SIGINT, shutting down gracefully...');
      await databaseManager.close();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      logger.info('Received SIGTERM, shutting down gracefully...');
      await databaseManager.close();
      process.exit(0);
    });

    // Start the review server
    await reviewServer.run();

  } catch (error) {
    logger.error('Failed to start AI Review Agent', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
