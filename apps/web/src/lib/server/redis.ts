import Redis from 'ioredis';

const globalForRedis = globalThis as unknown as { redis?: Redis };

function getRedis(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;

  if (!globalForRedis.redis) {
    const client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 800,
      enableOfflineQueue: false,
      retryStrategy: () => null, // Don't block requests if Redis is offline
    });
    client.on('error', () => {
      // Graceful degradation: API still serves from Postgres when Redis is down
    });
    globalForRedis.redis = client;
  }

  return globalForRedis.redis;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedis();
  if (!client) return null;
  try {
    if (client.status === 'wait') await client.connect();
    const raw = await client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
  const client = getRedis();
  if (!client) return;
  try {
    if (client.status === 'wait') await client.connect();
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Ignore cache write failures
  }
}

export async function cacheDelPrefix(prefix: string): Promise<void> {
  const client = getRedis();
  if (!client) return;
  try {
    if (client.status === 'wait') await client.connect();
    let cursor = '0';
    do {
      const [next, keys] = await client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
      cursor = next;
      if (keys.length > 0) await client.del(...keys);
    } while (cursor !== '0');
  } catch {
    // Ignore cache invalidation failures
  }
}

export async function invalidateCatalogCache(slug?: string): Promise<void> {
  await Promise.all([
    cacheDelPrefix('products:list:'),
    cacheDelPrefix('categories:'),
    slug ? cacheDelPrefix(`products:slug:${slug}`) : cacheDelPrefix('products:slug:'),
  ]);
}
