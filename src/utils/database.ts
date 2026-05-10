import sqlite3 from 'sqlite3';
import { Database, open } from 'sqlite';
import path from 'path';
import fs from 'fs';

export class DatabaseManager {
  private db: Database | null = null;
  private readonly dbPath: string;

  constructor(dbPath: string = './data/reviews.db') {
    this.dbPath = path.resolve(dbPath);
    this.ensureDataDirectory();
  }

  private ensureDataDirectory(): void {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  async initialize(): Promise<void> {
    try {
      this.db = await open({
        filename: this.dbPath,
        driver: sqlite3.Database
      });

      await this.createTables();
      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  private async createTables(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    // Reviews table
    await this.db.exec(`
      CREATE TABLE IF NOT EXISTS reviews (
        id TEXT PRIMARY KEY,
        rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
        title TEXT NOT NULL,
        text TEXT NOT NULL,
        date DATETIME NOT NULL,
        source TEXT NOT NULL CHECK (source IN ('app_store', 'play_store')),
        version TEXT,
        device TEXT,
        helpfulness INTEGER,
        processed BOOLEAN DEFAULT FALSE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Themes table
    await this.db.exec(`
      CREATE TABLE IF NOT EXISTS themes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        sentiment TEXT NOT NULL CHECK (sentiment IN ('positive', 'negative', 'neutral')),
        priority INTEGER DEFAULT 0,
        keywords TEXT, -- JSON array
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Review-Theme relationship table
    await this.db.exec(`
      CREATE TABLE IF NOT EXISTS review_themes (
        review_id TEXT NOT NULL,
        theme_id TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (review_id, theme_id),
        FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE,
        FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE CASCADE
      )
    `);

    // Action items table
    await this.db.exec(`
      CREATE TABLE IF NOT EXISTS action_items (
        id TEXT PRIMARY KEY,
        description TEXT NOT NULL,
        priority TEXT NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
        theme_id TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE CASCADE
      )
    `);

    // Weekly pulses table
    await this.db.exec(`
      CREATE TABLE IF NOT EXISTS weekly_pulses (
        id TEXT PRIMARY KEY,
        week DATETIME NOT NULL,
        top_themes TEXT, -- JSON array of theme IDs
        user_quotes TEXT, -- JSON array of quotes
        action_items TEXT, -- JSON array of action item IDs
        document_id TEXT,
        email_id TEXT,
        status TEXT NOT NULL CHECK (status IN ('draft', 'generated', 'sent')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for better performance
    await this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_reviews_date ON reviews(date);
      CREATE INDEX IF NOT EXISTS idx_reviews_source ON reviews(source);
      CREATE INDEX IF NOT EXISTS idx_reviews_processed ON reviews(processed);
      CREATE INDEX IF NOT EXISTS idx_themes_priority ON themes(priority);
      CREATE INDEX IF NOT EXISTS idx_action_items_priority ON action_items(priority);
      CREATE INDEX IF NOT EXISTS idx_weekly_pulses_week ON weekly_pulses(week);
    `);
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      this.db = null;
    }
  }

  getDatabase(): Database {
    if (!this.db) {
      throw new Error('Database not initialized. Call initialize() first.');
    }
    return this.db;
  }

  async backup(backupPath: string): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const backupDb = await open({
      filename: backupPath,
      driver: sqlite3.Database
    });

    try {
      await this.db.backup(backupDb);
      console.log(`Database backed up to ${backupPath}`);
    } finally {
      await backupDb.close();
    }
  }

  async executeTransaction<T>(callback: (db: Database) => Promise<T>): Promise<T> {
    if (!this.db) throw new Error('Database not initialized');

    await this.db.exec('BEGIN TRANSACTION');
    try {
      const result = await callback(this.db);
      await this.db.exec('COMMIT');
      return result;
    } catch (error) {
      await this.db.exec('ROLLBACK');
      throw error;
    }
  }

  async getStats(): Promise<{
    reviewCount: number;
    themeCount: number;
    actionItemCount: number;
    pulseCount: number;
  }> {
    if (!this.db) throw new Error('Database not initialized');

    const [reviewCount, themeCount, actionItemCount, pulseCount] = await Promise.all([
      this.db.get('SELECT COUNT(*) as count FROM reviews'),
      this.db.get('SELECT COUNT(*) as count FROM themes'),
      this.db.get('SELECT COUNT(*) as count FROM action_items'),
      this.db.get('SELECT COUNT(*) as count FROM weekly_pulses')
    ]);

    return {
      reviewCount: reviewCount.count,
      themeCount: themeCount.count,
      actionItemCount: actionItemCount.count,
      pulseCount: pulseCount.count
    };
  }
}

// Singleton instance
export const databaseManager = new DatabaseManager();
