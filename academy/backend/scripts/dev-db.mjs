import path from 'path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const dataDir = path.resolve(process.cwd(), '.pglite-data');
const port = Number(process.env.DEV_PG_PORT || 5433);

async function main() {
  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    port,
    host: '127.0.0.1',
  });

  await server.start();
  console.log(`[Dev PostgreSQL] Embedded PGlite server listening on 127.0.0.1:${port} (data: ${dataDir})`);

  const shutdown = async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[Dev PostgreSQL] Failed to start:', err);
  process.exit(1);
});
