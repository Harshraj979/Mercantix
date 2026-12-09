import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { parse } from 'csv-parse';
import { PrismaClient, ProductStatus, RoleName, UserStatus, VendorStatus } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_CSV = path.join(
  os.homedir(),
  '.cache',
  'kagglehub',
  'datasets',
  'PromptCloudHQ',
  'flipkart-products',
  'versions',
  '1',
  'flipkart_com-ecommerce_sample.csv',
);

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

function parseCategoryLevels(raw: string | undefined): [string, string | null] {
  if (!raw) return ['General', null];
  try {
    const arr = JSON.parse(raw);
    const tree = Array.isArray(arr) && typeof arr[0] === 'string' ? arr[0] : '';
    const parts = tree
      .split('>>')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return ['General', null];
    return [parts[0].slice(0, 60), parts[1] ? parts[1].slice(0, 60) : null];
  } catch {
    return ['General', null];
  }
}

function parseImages(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((u): u is string => typeof u === 'string' && /^https?:\/\//i.test(u))
      .slice(0, 2);
  } catch {
    return [];
  }
}

function parseArgs() {
  let file = process.env.FLIPKART_CSV_PATH || DEFAULT_CSV;
  let limit = Infinity;
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--file=')) file = arg.slice(7);
    else if (arg.startsWith('--limit=')) {
      const n = parseInt(arg.slice(8), 10);
      if (Number.isFinite(n) && n > 0) limit = n;
    }
  }
  return { file, limit };
}

interface ParsedRow {
  name: string;
  slug: string;
  description: string | null;
  price: number;
  parentCat: string;
  childCat: string | null;
  brand: string;
  images: string[];
  tags: string[];
}

async function readCsvRows(csvPath: string, limit: number): Promise<ParsedRow[]> {
  const rows: ParsedRow[] = [];
  const parser = fs
    .createReadStream(csvPath, { encoding: 'utf8' })
    .pipe(parse({ columns: true, relax_quotes: true, relax_column_count: true, skip_empty_lines: true }));

  for await (const raw of parser) {
    if (rows.length >= limit) break;

    const name = String(raw.product_name || '').trim().slice(0, 200);
    const price = Number(raw.discounted_price) || Number(raw.retail_price);
    if (!name || !Number.isFinite(price) || price <= 0) continue;

    const pid = String(raw.pid || raw.uniq_id || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    const baseSlug = slugify(name) || 'item';
    const slug = pid ? `${baseSlug}-${pid}` : `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;

    const [parentCat, childCat] = parseCategoryLevels(raw.product_category_tree);
    const brand = String(raw.brand || '').trim().slice(0, 60) || 'Mercantix Marketplace';
    const images = parseImages(raw.image);
    const description = String(raw.description || '').trim().slice(0, 2000) || null;
    const tags = Array.from(
      new Set([brand, parentCat, childCat].filter((x): x is string => Boolean(x)).map((s) => s.toLowerCase())),
    ).slice(0, 5);

    rows.push({ name, slug, description, price, parentCat, childCat, brand, images, tags });
  }

  return rows;
}

async function main() {
  const { file, limit } = parseArgs();
  if (!fs.existsSync(file)) {
    throw new Error(`CSV not found at ${file}. Pass --file=<path> or download via kagglehub.`);
  }

  console.log(`Reading Flipkart CSV: ${file}`);
  const rows = await readCsvRows(file, limit);
  console.log(`Parsed ${rows.length} valid product rows.`);

  // 1. Ensure VENDOR role & default password hash
  const vendorRole = await prisma.role.upsert({
    where: { name: RoleName.VENDOR },
    update: {},
    create: { name: RoleName.VENDOR },
  });
  const passwordHash = await bcrypt.hash('Password@123', 10);

  // 2. Group top 25 brands into Vendor storefronts + fallback 'Mercantix Marketplace'
  const brandCounts = new Map<string, number>();
  for (const r of rows) {
    brandCounts.set(r.brand, (brandCounts.get(r.brand) || 0) + 1);
  }
  const topBrands = new Set(
    Array.from(brandCounts.entries())
      .filter(([b]) => b !== 'Mercantix Marketplace')
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([b]) => b),
  );
  topBrands.add('Mercantix Marketplace');

  const vendorIdByBrand = new Map<string, string>();
  for (const brand of Array.from(topBrands)) {
    const brandSlug = slugify(brand) || 'marketplace';
    const email = `seller.${brandSlug}@mercantix.com`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        passwordHash,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
        roles: { create: { roleId: vendorRole.id } },
      },
    });
    const vendor = await prisma.vendor.upsert({
      where: { ownerUserId: user.id },
      update: {},
      create: {
        ownerUserId: user.id,
        storeName: brand,
        slug: `fk-${brandSlug}`,
        description: `Verified ${brand} storefront on Mercantix.`,
        status: VendorStatus.APPROVED,
        commissionRate: 10.0,
      },
    });
    vendorIdByBrand.set(brand, vendor.id);
  }
  const fallbackVendorId = vendorIdByBrand.get('Mercantix Marketplace');
  console.log(`Vendors ready: ${vendorIdByBrand.size}, fallbackVendorId=${fallbackVendorId}`);
  if (!fallbackVendorId) {
    throw new Error('Failed to resolve fallbackVendorId for Mercantix Marketplace');
  }

  // 3. Upsert top-2-level Categories
  const categoryIdByKey = new Map<string, string>();
  for (const r of rows) {
    const parentSlug = slugify(r.parentCat) || 'general';
    if (!categoryIdByKey.has(parentSlug)) {
      const cat = await prisma.category.upsert({
        where: { slug: parentSlug },
        update: {},
        create: { name: r.parentCat, slug: parentSlug },
      });
      categoryIdByKey.set(parentSlug, cat.id);
    }
    if (r.childCat) {
      const childSlug = `${parentSlug}-${slugify(r.childCat) || 'other'}`.slice(0, 90);
      if (!categoryIdByKey.has(childSlug)) {
        const child = await prisma.category.upsert({
          where: { slug: childSlug },
          update: {},
          create: {
            name: r.childCat,
            slug: childSlug,
            parentId: categoryIdByKey.get(parentSlug)!,
          },
        });
        categoryIdByKey.set(childSlug, child.id);
      }
    }
  }

  // 4. Deduplicate against existing slugs in DB
  const existing = await prisma.product.findMany({ select: { slug: true } });
  const seenSlugs = new Set(existing.map((p) => p.slug));
  const toInsert = rows.filter((r) => {
    if (seenSlugs.has(r.slug)) return false;
    seenSlugs.add(r.slug);
    return true;
  });

  console.log(`Inserting ${toInsert.length} new products in batches of 500...`);
  const BATCH = 500;
  let inserted = 0;

  for (let i = 0; i < toInsert.length; i += BATCH) {
    const chunk = toInsert.slice(i, i + BATCH);
    const productRows: any[] = [];
    const imageRows: any[] = [];
    const inventoryRows: any[] = [];

    for (const r of chunk) {
      const id = crypto.randomUUID();
      const parentSlug = slugify(r.parentCat) || 'general';
      const childSlug = r.childCat ? `${parentSlug}-${slugify(r.childCat) || 'other'}`.slice(0, 90) : null;
      const categoryId = (childSlug && categoryIdByKey.get(childSlug)) || categoryIdByKey.get(parentSlug)!;
      const vendorId = vendorIdByBrand.get(r.brand) || fallbackVendorId;

      productRows.push({
        id,
        vendorId,
        categoryId,
        name: r.name,
        slug: r.slug,
        description: r.description,
        tags: r.tags,
        price: r.price,
        status: ProductStatus.ACTIVE,
      });

      inventoryRows.push({
        productId: id,
        availableQuantity: 25 + (i % 75),
        reservedQuantity: 0,
      });

      r.images.forEach((url, idx) => {
        imageRows.push({
          productId: id,
          storageKey: url,
          altText: r.name,
          position: idx,
        });
      });
    }

    await prisma.product.createMany({ data: productRows, skipDuplicates: true });
    await prisma.inventory.createMany({ data: inventoryRows, skipDuplicates: true });
    if (imageRows.length > 0) {
      await prisma.productImage.createMany({ data: imageRows, skipDuplicates: true });
    }

    inserted += chunk.length;
    if (inserted % 2500 === 0 || inserted === toInsert.length) {
      console.log(`  Imported ${inserted} / ${toInsert.length}`);
    }
  }

  console.log(`Done. Total products in DB: ${await prisma.product.count()}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error('Flipkart import failed:', err);
    await prisma.$disconnect();
    process.exit(1);
  });
