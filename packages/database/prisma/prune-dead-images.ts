import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const CONCURRENCY = 100;
const TIMEOUT_MS = 4000;

async function isImageReachable(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const images = await prisma.productImage.findMany({
    select: { id: true, storageKey: true },
  });

  console.log(`Checking ${images.length} product image URLs (concurrency=${CONCURRENCY})...`);
  const deadIds: string[] = [];
  let checked = 0;

  for (let i = 0; i < images.length; i += CONCURRENCY) {
    const batch = images.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (img) => ({
        id: img.id,
        ok: await isImageReachable(img.storageKey),
      })),
    );
    for (const r of results) {
      if (!r.ok) deadIds.push(r.id);
    }
    checked += batch.length;
    if (checked % 2000 === 0 || checked === images.length) {
      console.log(`  Checked ${checked} / ${images.length} (dead so far: ${deadIds.length})`);
    }
  }

  if (deadIds.length > 0) {
    console.log(`Deleting ${deadIds.length} broken ProductImage rows...`);
    for (let i = 0; i < deadIds.length; i += 1000) {
      await prisma.productImage.deleteMany({
        where: { id: { in: deadIds.slice(i, i + 1000) } },
      });
    }
  }

  const deletedProducts = await prisma.product.deleteMany({
    where: {
      images: { none: {} },
      orderItems: { none: {} },
    },
  });

  console.log(`Removed ${deletedProducts.count} products with no working images.`);
  console.log(`Remaining products in DB: ${await prisma.product.count()}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error('Prune failed:', err);
    await prisma.$disconnect();
    process.exit(1);
  });
