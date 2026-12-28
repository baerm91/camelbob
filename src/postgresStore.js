import pg from 'pg';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { getCache } from '@vercel/functions';

let pool;
let ready;
const ddl = `CREATE TABLE IF NOT EXISTS camelbob_state_v1 (
  path text PRIMARY KEY, rev bigint NOT NULL, payload text NOT NULL
)`;

export async function initialize(db) {
  await db.query(ddl);
}

async function database() {
  if (!pool) {
    const url = process.env.CAMELBOB_DATABASE_URL;
    if (!url) throw new Error('Camelbob PostgreSQL connection missing');
    pool = new pg.Pool({connectionString:url, max:3, idleTimeoutMillis:10000,
      connectionTimeoutMillis:10000, allowExitOnIdle:true});
    pool.on('error', () => console.error('Camelbob PostgreSQL connection lost'));
  }
  ready ??= initialize(pool).catch(err => { ready = undefined; throw err; });
  await ready;
  return pool;
}

// Never retry a failed DB write against Blob. Only seed absent rows at cutover.
// payload is text to preserve JS property order for snapshotDigest and no-op checks.
export function postgresStore(blob, connect = database, signal = getCache) {
  const path = blob.key;
  const key = 'pg-v1:' + path;
  const stats = {reads:0, writes:0, conflicts:0, imports:0, backups:0, backupErrors:0};
  const select = 'SELECT rev,payload FROM camelbob_state_v1 WHERE path=$1';
  return {
    key, stats,
    archive: value => blob.archive(value),
    retrieve: name => blob.retrieve(name),
    async read(etag) {
      const db = await connect();
      stats.reads++;
      let row;
      if (etag != null) {
        const result = await db.query(
          'SELECT rev, CASE WHEN rev <> $2 THEN payload END AS payload FROM camelbob_state_v1 WHERE path=$1',
          [path,etag]);
        row = result.rows[0];
        if (!row) throw new Error('Missing PostgreSQL state');
        if (String(row.rev) === etag) return null;
      } else {
        row = (await db.query(select,[path])).rows[0];
        if (!row) {
          const old = await blob.read();
          if (!old) return null;
          const data = old.data;
          if (!Number.isSafeInteger(data?.revision) || data.revision < 0 ||
              (path === 'game/adventures.json' ? !Array.isArray(data.adventures) : !data.slots?.[data.active])) {
            throw new Error('Invalid legacy snapshot');
          }
          const seed = await db.query(
            'INSERT INTO camelbob_state_v1(path,rev,payload) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
            [path,data.revision,JSON.stringify(data)]);
          stats.imports += seed.rowCount;
          row = (await db.query(select,[path])).rows[0];
        }
      }
      const data = JSON.parse(row.payload);
      if (String(data.revision) !== String(row.rev)) throw new Error('State revision mismatch');
      return {etag:String(row.rev),data};
    },
    async write(data,etag,checkpoint=false) {
      const db = await connect();
      if (!Number.isSafeInteger(data.revision) || data.revision !== Number(etag ?? 0)+1)
        throw new Error('Invalid revision increment');
      const args = [path,data.revision,JSON.stringify(data)];
      const result = etag == null
        ? await db.query('INSERT INTO camelbob_state_v1(path,rev,payload) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',args)
        : await db.query('UPDATE camelbob_state_v1 SET rev=$2,payload=$3 WHERE path=$1 AND rev=$4',[...args,etag]);
      if (!result.rowCount) {
        stats.conflicts++;
        throw new BlobPreconditionFailedError();
      }
      stats.writes++;
      try { await signal().set(key,data.revision,{ttl:600}); } catch { /* polling recovers */ }
      if (checkpoint) {
        try {
          const archive = await blob.archive({path,revision:data.revision,data});
          stats.backups++;
          console.info('camelbob checkpoint',archive,stats);
        } catch {
          stats.backupErrors++;
          console.error('Camelbob checkpoint failed after commit',data.revision);
        }
      }
      return String(data.revision);
    }
  };
}

export function configuredStore(blob) {
  const mode = process.env.CAMELBOB_STORAGE || 'blob';
  if (mode === 'blob') return blob;
  if (mode !== 'postgres') throw new Error('Unknown CAMELBOB_STORAGE');
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')
    throw new Error('Production migration disabled outside production');
  return postgresStore(blob);
}
