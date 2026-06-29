import path from 'path';
import fs from 'fs';
import sqlite3 from 'better-sqlite3';
import mysql from 'mysql2/promise';
import { Client } from 'pg';

export interface DBConfig {
  type: 'sqlite' | 'mysql' | 'postgres';
  mysqlHost?: string;
  mysqlPort?: number;
  mysqlUser?: string;
  mysqlPassword?: string;
  mysqlDatabase?: string;
  postgresConnectionString?: string;
}

const CONFIG_PATH = path.resolve(process.cwd(), 'db-config.json');

export function getDBConfig(): DBConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const data = fs.readFileSync(CONFIG_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error reading db-config.json:', e);
  }
  return { type: 'sqlite' };
}

export function saveDBConfig(config: DBConfig) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error writing db-config.json:', e);
    throw new Error('Failed to save database configuration.');
  }
}

export interface DictionaryEntry {
  word: string;
  pos?: string;
  definition: string;
  source: 'mcfnlp';
}

export async function testMySQLConnection(config: DBConfig): Promise<boolean> {
  try {
    const connection = await mysql.createConnection({
      host: config.mysqlHost || 'localhost',
      port: config.mysqlPort || 3306,
      user: config.mysqlUser || 'root',
      password: config.mysqlPassword || '',
      database: config.mysqlDatabase || 'english_myanmar_dict',
      connectTimeout: 5000,
    });
    await connection.ping();
    await connection.end();
    return true;
  } catch (e) {
    console.error('MySQL connection test failed:', e);
    return false;
  }
}

export async function testPostgresConnection(config: DBConfig): Promise<boolean> {
  try {
    if (!config.postgresConnectionString) return false;
    const client = new Client({
      connectionString: config.postgresConnectionString,
      connectionTimeoutMillis: 5000,
    });
    await client.connect();
    await client.query('SELECT 1');
    await client.end();
    return true;
  } catch (e) {
    console.error('PostgreSQL connection test failed:', e);
    return false;
  }
}

export async function queryDictionary(search: string): Promise<DictionaryEntry[]> {
  const config = getDBConfig();
  const searchClean = search.trim();
  const searchLower = searchClean.toLowerCase();
  if (!searchLower) return [];

  // Detect if query contains Myanmar Unicode characters (range: U+1000 - U+109F)
  const hasMyanmar = /[\u1000-\u109f]/.test(searchClean);

  const rawResults: DictionaryEntry[] = [];

  if (config.type === 'mysql') {
    const connection = await mysql.createConnection({
      host: config.mysqlHost || 'localhost',
      port: config.mysqlPort || 3306,
      user: config.mysqlUser || 'root',
      password: config.mysqlPassword || '',
      database: config.mysqlDatabase || 'english_myanmar_dict',
    });

    try {
      if (hasMyanmar) {
        // Myanmar to English search
        try {
          const [rows]: any = await connection.execute(
            'SELECT word, pos, definition FROM dictionary WHERE definition LIKE ? LIMIT 50',
            [`%${searchClean}%`]
          );
          for (const row of rows) {
            rawResults.push({
              word: row.word,
              pos: row.pos || 'n/a',
              definition: row.definition,
              source: 'mcfnlp',
            });
          }
        } catch (e) {
          console.error('Error querying Myanmar definitions in MySQL:', e);
        }
      } else {
        // English to Myanmar search
        try {
          const [rows]: any = await connection.execute(
            'SELECT word, pos, definition FROM dictionary WHERE LOWER(word) = ? OR LOWER(word) LIKE ? LIMIT 50',
            [searchLower, `%${searchLower}%`]
          );
          for (const row of rows) {
            rawResults.push({
              word: row.word,
              pos: row.pos || 'n/a',
              definition: row.definition,
              source: 'mcfnlp',
            });
          }
        } catch (e) {
          console.error('Error querying English words in MySQL:', e);
        }
      }
    } finally {
      await connection.end();
    }
  } else if (config.type === 'postgres') {
    if (!config.postgresConnectionString) {
      throw new Error('PostgreSQL connection string is not configured.');
    }
    const client = new Client({
      connectionString: config.postgresConnectionString,
    });
    await client.connect();

    try {
      if (hasMyanmar) {
        // Myanmar to English search
        try {
          const res = await client.query(
            'SELECT word, pos, definition FROM dictionary WHERE definition LIKE $1 LIMIT 50',
            [`%${searchClean}%`]
          );
          for (const row of res.rows) {
            rawResults.push({
              word: row.word,
              pos: row.pos || 'n/a',
              definition: row.definition,
              source: 'mcfnlp',
            });
          }
        } catch (e) {
          console.error('Error querying Myanmar definitions in PostgreSQL:', e);
        }
      } else {
        // English to Myanmar search
        try {
          const res = await client.query(
            'SELECT word, pos, definition FROM dictionary WHERE LOWER(word) = $1 OR LOWER(word) LIKE $2 LIMIT 50',
            [searchLower, `%${searchLower}%`]
          );
          for (const row of res.rows) {
            rawResults.push({
              word: row.word,
              pos: row.pos || 'n/a',
              definition: row.definition,
              source: 'mcfnlp',
            });
          }
        } catch (e) {
          console.error('Error querying English words in PostgreSQL:', e);
        }
      }
    } finally {
      await client.end();
    }
  } else {
    // SQLite connection
    const dbPath = path.resolve(process.cwd(), '../data/dictionary.db');
    const db = new sqlite3(dbPath);

    try {
      if (hasMyanmar) {
        // Myanmar to English search
        try {
          const stmt = db.prepare(
            'SELECT word, pos, definition FROM dictionary WHERE definition LIKE ? LIMIT 50'
          );
          const rows = stmt.all(`%${searchClean}%`) as any[];
          for (const row of rows) {
            rawResults.push({
              word: row.word,
              pos: row.pos || 'n/a',
              definition: row.definition,
              source: 'mcfnlp',
            });
          }
        } catch (e) {
          console.error('Error querying Myanmar definitions in SQLite:', e);
        }
      } else {
        // English to Myanmar search
        try {
          const stmt = db.prepare(
            'SELECT word, pos, definition FROM dictionary WHERE LOWER(word) = ? OR LOWER(word) LIKE ? LIMIT 50'
          );
          const rows = stmt.all(searchLower, `%${searchLower}%`) as any[];
          for (const row of rows) {
            rawResults.push({
              word: row.word,
              pos: row.pos || 'n/a',
              definition: row.definition,
              source: 'mcfnlp',
            });
          }
        } catch (e) {
          console.error('Error querying English words in SQLite:', e);
        }
      }
    } finally {
      db.close();
    }
  }

  // Group duplicate words to return a single merged result per word
  const groupedResults: DictionaryEntry[] = [];
  const seen = new Map<string, DictionaryEntry>();

  for (const entry of rawResults) {
    const key = entry.word.toLowerCase();
    if (seen.has(key)) {
      const existing = seen.get(key)!;
      // Join definitions with newline
      existing.definition = `${existing.definition}\n${entry.definition}`;
      
      // Combine parts of speech
      if (entry.pos && entry.pos !== 'n/a') {
        if (!existing.pos || existing.pos === 'n/a') {
          existing.pos = entry.pos;
        } else {
          const existingParts = existing.pos.split(', ');
          if (!existingParts.includes(entry.pos)) {
            existing.pos = `${existing.pos}, ${entry.pos}`;
          }
        }
      }
    } else {
      const copy = { ...entry };
      groupedResults.push(copy);
      seen.set(key, copy);
    }
  }

  // Sort grouped entries
  groupedResults.sort((a, b) => {
    if (hasMyanmar) {
      // Myanmar search: prioritize definitions that exactly match or start with the query
      const aExact = a.definition.trim() === searchClean;
      const bExact = b.definition.trim() === searchClean;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      const aStartsWith = a.definition.startsWith(searchClean);
      const bStartsWith = b.definition.startsWith(searchClean);
      if (aStartsWith && !bStartsWith) return -1;
      if (!aStartsWith && bStartsWith) return 1;
    } else {
      // English search: prioritize exact word matches
      const aExact = a.word.toLowerCase() === searchLower;
      const bExact = b.word.toLowerCase() === searchLower;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;
    }
    return a.word.localeCompare(b.word);
  });

  return groupedResults;
}
