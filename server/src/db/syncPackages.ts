import prisma from './prisma.js';
import { PRE_MADE_PACKAGES } from '../data/packagesData.js';

async function syncCelebrationPackages() {
  console.log('🔄 Substituting celebration packages in PostgreSQL...');

  // Remove old pre-made packages so the 5 new Gena celebration packages replace them cleanly
  await prisma.package.deleteMany({});

  for (const p of PRE_MADE_PACKAGES) {
    await prisma.package.create({
      data: {
        id: p.id,
        name: p.name,
        amharicName: p.amharicName || null,
        tagline: p.tagline || null,
        amharicTagline: p.amharicTagline || null,
        description: p.description,
        amharicDescription: p.amharicDescription || null,
        categoryCount: p.categoryCount || (p.items ? new Set(p.items.map((i) => i.category)).size : 1),
        items: p.items as any,
        originalPrice: Number(p.originalPrice),
        packagePrice: Number(p.packagePrice),
        savings: Number(p.savings ?? Math.max(0, p.originalPrice - p.packagePrice)),
        livestockOptions: p.livestockOptions ? (p.livestockOptions as any) : undefined,
        badge: p.badge || 'Special Package',
        image: p.image,
        featured: Boolean(p.featured),
        totalSlots: Number(p.totalSlots ?? 10),
        availableSlots: Number(p.availableSlots ?? (p.totalSlots ?? 10)),
        isOutOfStock: Boolean(p.isOutOfStock ?? false)
      }
    });
  }

  console.log(`✅ Seeded ${PRE_MADE_PACKAGES.length} celebration packages successfully!`);
}

syncCelebrationPackages()
  .catch((err) => {
    console.error('❌ Failed to substitute celebration packages:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
