import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import migrations from '../../drizzle/migrations';
import * as schema from './schema';

const createDb = (client: SQLiteDatabase) => drizzle(client, { schema });

export type DB = ReturnType<typeof createDb>;

// Se abren en initDatabase(), antes de mostrar ninguna pantalla. Abrir de forma asíncrona evita
// bloquear el hilo de JS y, en web, esperar a que el worker de SQLite esté listo.
export let sqlite: SQLiteDatabase;
export let db: DB;

export async function openDatabase() {
  sqlite = await openDatabaseAsync('simple-workout.db');
  db = createDb(sqlite);
  try {
    await sqlite.execAsync('PRAGMA journal_mode = WAL;');
  } catch {
    // En web (wa-sqlite) WAL no siempre está disponible; el modo por defecto sirve.
  }
  await migrate(db, migrations);
}
