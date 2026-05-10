import dotenv from 'dotenv';
import { databaseManager } from '../utils/database.js';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Test database setup
export const setupTestDatabase = async (): Promise<void> => {
  try {
    await databaseManager.initialize();
    console.log('Test database initialized');
  } catch (error) {
    console.error('Failed to initialize test database:', error);
    throw error;
  }
};

// Test database cleanup
export const cleanupTestDatabase = async (): Promise<void> => {
  try {
    await databaseManager.close();
    console.log('Test database cleaned up');
  } catch (error) {
    console.error('Failed to cleanup test database:', error);
    throw error;
  }
};

// Global test setup
beforeAll(async () => {
  await setupTestDatabase();
});

afterAll(async () => {
  await cleanupTestDatabase();
});
