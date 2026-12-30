import prisma from './prisma.js';
import { Animal, Order, User, AdminNotification, BankAccount, SavedPackage, PackageCatalogItem, PreMadePackage, ContactMessage } from '../types/index.js';
import { PRE_MADE_PACKAGES } from '../data/packagesData.js';
import { normalizeEthiopianPhone } from '../utils/phone.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
const RECEIPTS_DIR = path.resolve(__dirname, '../../receipts');

const tryDeleteSlipFile = (fileUrl?: string | null) => {
  if (!fileUrl) return;
  try {
    const filename = path.basename(fileUrl);
    // Check private receipts directory first
    const receiptsPath = path.join(RECEIPTS_DIR, filename);
    if (fs.existsSync(receiptsPath)) {
      fs.unlinkSync(receiptsPath);
      return;
    }
    // Check legacy uploads directory
    const uploadsPath = path.join(UPLOADS_DIR, filename);
    if (fs.existsSync(uploadsPath)) {
      fs.unlinkSync(uploadsPath);
    }
  } catch (e) {
    console.warn('Could not delete receipt slip file from disk:', e);
  }
};

const normalizeAnimalImages = (raw: any): string[] => {
  if (Array.isArray(raw)) {
    return raw.flatMap(img => (typeof img === 'string' ? img.trim().split(/\s+/) : [])).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim().split(/\s+/).filter(Boolean);
  }
  return [];
};

export class PostgresDB {
  // ==================== ANIMALS ====================
  public static async getAnimals(): Promise<Animal[]> {
    const animals = await prisma.animal.findMany({
      orderBy: { createdAt: 'desc' }
    });
    return animals.map(a => ({
      ...a,
      images: normalizeAnimalImages(a.images),
      type: a.type as Animal['type'],
      gender: a.gender as Animal['gender'],
      status: a.status as Animal['status'],
      video: a.video || undefined,
      createdAt: a.createdAt.toISOString()
    }));
  }

  public static async getAnimalById(id: string): Promise<Animal | null> {
    const animal = await prisma.animal.findFirst({
      where: { id: { equals: id, mode: 'insensitive' } }
    });
    if (!animal) return null;
    return {
      ...animal,
      images: normalizeAnimalImages(animal.images),
      type: animal.type as Animal['type'],
      gender: animal.gender as Animal['gender'],
      status: animal.status as Animal['status'],
      video: animal.video || undefined,
      createdAt: animal.createdAt.toISOString()
    };
  }

  public static async createAnimal(animalData: Animal): Promise<Animal> {
    const created = await prisma.animal.create({
      data: {
        id: animalData.id,
        type: animalData.type,
        breed: animalData.breed,
        gender: animalData.gender,
        weight: Number(animalData.weight),
        color: animalData.color,
        price: Number(animalData.price),
        quantity: animalData.quantity !== undefined ? Number(animalData.quantity) : 1,
        location: animalData.location,
        description: animalData.description,
        status: animalData.status || 'available',
        images: animalData.images || [],
        video: animalData.video || null,
        featured: Boolean(animalData.featured),
        characteristics: animalData.characteristics || [],
        createdAt: animalData.createdAt ? new Date(animalData.createdAt) : new Date()
      }
    });

    return {
      ...created,
      type: created.type as Animal['type'],
      gender: created.gender as Animal['gender'],
      status: created.status as Animal['status'],
      video: created.video || undefined,
      createdAt: created.createdAt.toISOString()
    };
  }

  public static async updateAnimal(id: string, updates: Partial<Animal>): Promise<Animal | null> {
    const existing = await prisma.animal.findFirst({
      where: { id: { equals: id, mode: 'insensitive' } }
    });
    if (!existing) return null;

    let finalQuantity: number | undefined = updates.quantity !== undefined ? Number(updates.quantity) : undefined;
    if (updates.status === 'available') {
      if (finalQuantity !== undefined) {
        finalQuantity = Math.max(1, finalQuantity);
      } else if (existing.quantity <= 0) {
        finalQuantity = 1;
      }
    }

    const updated = await prisma.animal.update({
      where: { id: existing.id },
      data: {
        ...(updates.type && { type: updates.type }),
        ...(updates.breed && { breed: updates.breed }),
        ...(updates.gender && { gender: updates.gender }),
        ...(updates.weight !== undefined && { weight: Number(updates.weight) }),
        ...(updates.color && { color: updates.color }),
        ...(updates.price !== undefined && { price: Number(updates.price) }),
        ...(finalQuantity !== undefined && { quantity: finalQuantity }),
        ...(updates.location && { location: updates.location }),
        ...(updates.description && { description: updates.description }),
        ...(updates.status && { status: updates.status }),
        ...(updates.images !== undefined && { images: normalizeAnimalImages(updates.images) }),
        ...(updates.video !== undefined && { video: updates.video || null }),
        ...(updates.featured !== undefined && { featured: Boolean(updates.featured) }),
        ...(updates.characteristics && { characteristics: updates.characteristics })
      }
    });

    return {
      ...updated,
      images: normalizeAnimalImages(updated.images),
      type: updated.type as Animal['type'],
      gender: updated.gender as Animal['gender'],
      status: updated.status as Animal['status'],
      video: updated.video || undefined,
      createdAt: updated.createdAt.toISOString()
    };
  }

  public static async deleteAnimal(id: string): Promise<boolean> {
    const existing = await prisma.animal.findFirst({
      where: { id: { equals: id, mode: 'insensitive' } }
    });
    if (!existing) return false;

    await prisma.animal.delete({
      where: { id: existing.id }
    });
    return true;
  }

  // ==================== USERS ====================
  public static async getUsers(): Promise<User[]> {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' }
    });
    return users.map(u => ({
      ...u,
      role: u.role as User['role'],
      createdAt: u.createdAt.toISOString()
    }));
  }

  public static async findUserByEmail(email: string): Promise<User | null> {
    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } }
    });
    if (!user) return null;
    return {
      ...user,
      role: user.role as User['role'],
      createdAt: user.createdAt.toISOString()
    };
  }

  public static async findUserByPhone(phone: string): Promise<User | null> {
    const normalized = normalizeEthiopianPhone(phone);
    if (!normalized) return null;
    const user = await prisma.user.findFirst({
      where: {
        phone: { in: [normalized, `+251${normalized.slice(1)}`, normalized.slice(1)] }
      }
    });
    if (!user) return null;
    return {
      ...user,
      role: user.role as User['role'],
      createdAt: user.createdAt.toISOString()
    };
  }

  public static async claimGuestOrdersByPhone(userId: string, phone: string): Promise<number> {
    const normalized = normalizeEthiopianPhone(phone);
    if (!userId || !normalized) return 0;
    try {
      const result = await prisma.order.updateMany({
        where: {
          customerPhone: normalized,
          userId: null
        },
        data: {
          userId
        }
      });
      return result.count;
    } catch (err) {
      console.warn('Error claiming guest orders by phone:', err);
      return 0;
    }
  }

  public static async findUserById(id: string): Promise<User | null> {
    const user = await prisma.user.findUnique({
      where: { id }
    });
    if (!user) return null;
    return {
      ...user,
      role: user.role as User['role'],
      createdAt: user.createdAt.toISOString()
    };
  }

  public static async createUser(userData: User): Promise<User> {
    const created = await prisma.user.create({
      data: {
        id: userData.id,
        name: userData.name,
        email: userData.email.toLowerCase(),
        phone: userData.phone,
        passwordHash: userData.passwordHash,
        role: userData.role || 'customer',
        createdAt: userData.createdAt ? new Date(userData.createdAt) : new Date()
      }
    });
    return {
      ...created,
      role: created.role as User['role'],
      createdAt: created.createdAt.toISOString()
    };
  }

  public static async updateUserPhone(userId: string, phone: string): Promise<User | null> {
    try {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { phone }
      });
      return {
        ...updated,
        role: updated.role as User['role'],
        createdAt: updated.createdAt.toISOString()
      };
    } catch (e) {
      console.error('Failed to update user phone:', e);
      return null;
    }
  }

  public static async updateUserPassword(userId: string, passwordHash: string): Promise<boolean> {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: { passwordHash }
      });
      return true;
    } catch (e) {
      console.error('Failed to update user password in Postgres:', e);
      return false;
    }
  }

  // ==================== SAVED PACKAGES ====================
  public static async getSavedPackages(userId?: string): Promise<SavedPackage[]> {
    const saved = await prisma.savedPackage.findMany({
      where: userId ? { userId } : {},
      orderBy: { createdAt: 'desc' }
    });
    return saved.map(s => ({
      id: s.id,
      userId: s.userId || undefined,
      name: s.name,
      description: s.description || undefined,
      items: (s.items as unknown) as PackageCatalogItem[],
      totalPrice: s.totalPrice,
      createdAt: s.createdAt.toISOString()
    }));
  }

  public static async createSavedPackage(data: {
    userId?: string;
    name: string;
    description?: string;
    items: PackageCatalogItem[];
    totalPrice: number;
  }): Promise<SavedPackage> {
    const created = await prisma.savedPackage.create({
      data: {
        userId: data.userId || null,
        name: data.name,
        description: data.description || null,
        items: data.items as any,
        totalPrice: Number(data.totalPrice)
      }
    });
    return {
      id: created.id,
      userId: created.userId || undefined,
      name: created.name,
      description: created.description || undefined,
      items: (created.items as unknown) as PackageCatalogItem[],
      totalPrice: created.totalPrice,
      createdAt: created.createdAt.toISOString()
    };
  }

  public static async deleteSavedPackage(id: string, userId?: string): Promise<boolean> {
    try {
      const existing = await prisma.savedPackage.findFirst({
        where: {
          id,
          ...(userId && { userId })
        }
      });
      if (!existing) return false;

      await prisma.savedPackage.delete({
        where: { id }
      });
      return true;
    } catch {
      return false;
    }
  }

  // ==================== CELEBRATION PACKAGES ====================
  private static formatPackageRow(p: any, fallbackImage?: string): PreMadePackage {
    const totalSlots = p.totalSlots !== undefined && p.totalSlots !== null ? Number(p.totalSlots) : 10;
    const availableSlots = p.availableSlots !== undefined && p.availableSlots !== null ? Number(p.availableSlots) : totalSlots;
    const isOutOfStock = p.isOutOfStock !== undefined && p.isOutOfStock !== null ? Boolean(p.isOutOfStock) : availableSlots <= 0;

    let safeImage = p.image;
    if (
      typeof safeImage !== 'string' ||
      (!safeImage.startsWith('https://') &&
        !safeImage.startsWith('/') &&
        !safeImage.startsWith('http://localhost') &&
        !safeImage.startsWith('http://127.0.0.1'))
    ) {
      const canonical = PRE_MADE_PACKAGES.find(c => c.id === p.id);
      safeImage = fallbackImage || (canonical ? canonical.image : 'https://images.unsplash.com/photo-1484557052118-f32bd25b45b5?auto=format&fit=crop&fm=webp&q=65&w=480&h=208');
    }

    return {
      id: p.id,
      name: p.name,
      amharicName: p.amharicName || undefined,
      tagline: p.tagline || '',
      amharicTagline: p.amharicTagline || undefined,
      description: p.description,
      amharicDescription: p.amharicDescription || undefined,
      categoryCount: p.categoryCount,
      items: (p.items as unknown) as PackageCatalogItem[],
      originalPrice: Number(p.originalPrice),
      packagePrice: Number(p.packagePrice),
      savings: Number(p.savings ?? Math.max(0, Number(p.originalPrice) - Number(p.packagePrice))),
      livestockOptions: Array.isArray(p.livestockOptions) ? p.livestockOptions : undefined,
      badge: p.badge,
      image: safeImage,
      featured: p.featured,
      totalSlots,
      availableSlots,
      isOutOfStock
    };
  }

  public static async getPackages(): Promise<PreMadePackage[]> {
    try {
      const db = prisma as any;
      const count = await db.package.count();
      if (count === 0) {
        // Seed initial packages into PostgreSQL
        for (const p of PRE_MADE_PACKAGES) {
          await db.package.create({
            data: {
              id: p.id,
              name: p.name,
              amharicName: p.amharicName || null,
              tagline: p.tagline || null,
              amharicTagline: p.amharicTagline || null,
              description: p.description,
              amharicDescription: p.amharicDescription || null,
              categoryCount: p.categoryCount || (p.items ? new Set(p.items.map(i => i.category)).size : 1),
              items: p.items as any,
              originalPrice: Number(p.originalPrice),
              packagePrice: Number(p.packagePrice),
              savings: Number(p.savings ?? Math.max(0, p.originalPrice - p.packagePrice)),
              livestockOptions: p.livestockOptions ? (p.livestockOptions as any) : null,
              badge: p.badge || 'Special Package',
              image: p.image,
              featured: Boolean(p.featured),
              totalSlots: Number(p.totalSlots ?? 10),
              availableSlots: Number(p.availableSlots ?? (p.totalSlots ?? 10)),
              isOutOfStock: Boolean(p.isOutOfStock ?? false)
            }
          });
        }
      }

      const packages = await db.package.findMany({
        orderBy: { createdAt: 'asc' }
      });

      const canonicalOrder = [
        'pkg-classic-gift',
        'pkg-standard-gena',
        'pkg-family-gena',
        'pkg-prestige-gift',
        'pkg-royal-premium'
      ];
      packages.sort((a: any, b: any) => {
        const idxA = canonicalOrder.indexOf(a.id);
        const idxB = canonicalOrder.indexOf(b.id);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        if (a.featured !== b.featured) return b.featured ? 1 : -1;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });

      return packages.map((p: any) => this.formatPackageRow(p));
    } catch (e) {
      console.error('Error fetching packages from DB:', e);
      return PRE_MADE_PACKAGES;
    }
  }

  public static async getPackageById(id: string): Promise<PreMadePackage | null> {
    try {
      const db = prisma as any;
      const p = await db.package.findFirst({
        where: { id: { equals: id, mode: 'insensitive' } }
      });
      if (!p) return null;
      return this.formatPackageRow(p);
    } catch {
      return null;
    }
  }

  public static async createPackage(data: {
    name: string;
    amharicName?: string;
    tagline?: string;
    amharicTagline?: string;
    description: string;
    amharicDescription?: string;
    items: PackageCatalogItem[];
    originalPrice: number;
    packagePrice: number;
    livestockOptions?: PreMadePackage['livestockOptions'];
    badge?: string;
    image: string;
    featured?: boolean;
    totalSlots?: number;
    availableSlots?: number;
  }): Promise<PreMadePackage> {
    const id = `pkg-${Date.now().toString().slice(-6)}`;
    const originalPrice = Number(data.originalPrice);
    const packagePrice = Number(data.packagePrice);
    const savings = Math.max(0, originalPrice - packagePrice);
    const categoryCount = data.items && data.items.length > 0
      ? new Set(data.items.map(i => i.category)).size
      : 1;
    const totalSlots = data.totalSlots !== undefined ? Number(data.totalSlots) : 10;
    const availableSlots = data.availableSlots !== undefined ? Number(data.availableSlots) : totalSlots;
    const isOutOfStock = availableSlots <= 0;

    const db = prisma as any;
    const created = await db.package.create({
      data: {
        id,
        name: data.name.trim(),
        amharicName: data.amharicName ? data.amharicName.trim() : null,
        tagline: data.tagline ? data.tagline.trim() : null,
        amharicTagline: data.amharicTagline ? data.amharicTagline.trim() : null,
        description: data.description.trim(),
        amharicDescription: data.amharicDescription ? data.amharicDescription.trim() : null,
        categoryCount,
        items: data.items as any,
        originalPrice,
        packagePrice,
        savings,
        livestockOptions: data.livestockOptions && data.livestockOptions.length > 0 ? (data.livestockOptions as any) : null,
        badge: data.badge ? data.badge.trim() : 'Special Package',
        image: data.image.trim(),
        featured: Boolean(data.featured),
        totalSlots,
        availableSlots,
        isOutOfStock
      }
    });

    return this.formatPackageRow(created);
  }

  public static async updatePackage(
    id: string,
    data: Partial<{
      name: string;
      amharicName: string | null;
      tagline: string | null;
      amharicTagline: string | null;
      description: string;
      amharicDescription: string | null;
      items: PackageCatalogItem[];
      originalPrice: number;
      packagePrice: number;
      livestockOptions: PreMadePackage['livestockOptions'] | null;
      badge: string;
      image: string;
      featured: boolean;
      totalSlots: number;
      availableSlots: number;
    }>
  ): Promise<PreMadePackage | null> {
    try {
      const db = prisma as any;
      const existing = await db.package.findFirst({
        where: { id: { equals: id, mode: 'insensitive' } }
      });
      if (!existing) return null;

      const items = data.items !== undefined ? data.items : (existing.items as PackageCatalogItem[]);
      const originalPrice = data.originalPrice !== undefined ? Number(data.originalPrice) : Number(existing.originalPrice);
      const packagePrice = data.packagePrice !== undefined ? Number(data.packagePrice) : Number(existing.packagePrice);
      const savings = Math.max(0, originalPrice - packagePrice);
      const categoryCount = items && items.length > 0
        ? new Set(items.map(i => i.category)).size
        : existing.categoryCount || 1;
      const availableSlots = data.availableSlots !== undefined
        ? Math.max(0, Number(data.availableSlots))
        : Number(existing.availableSlots ?? 10);
      const totalSlots = data.totalSlots !== undefined
        ? Math.max(availableSlots, Number(data.totalSlots))
        : Math.max(availableSlots, Number(existing.totalSlots ?? 10));
      const isOutOfStock = availableSlots <= 0;

      const updated = await db.package.update({
        where: { id: existing.id },
        data: {
          ...(data.name !== undefined && { name: data.name.trim() }),
          ...(data.amharicName !== undefined && { amharicName: data.amharicName ? data.amharicName.trim() : null }),
          ...(data.tagline !== undefined && { tagline: data.tagline ? data.tagline.trim() : null }),
          ...(data.amharicTagline !== undefined && { amharicTagline: data.amharicTagline ? data.amharicTagline.trim() : null }),
          ...(data.description !== undefined && { description: data.description.trim() }),
          ...(data.amharicDescription !== undefined && { amharicDescription: data.amharicDescription ? data.amharicDescription.trim() : null }),
          ...(data.items !== undefined && { items: items as any, categoryCount }),
          originalPrice,
          packagePrice,
          savings,
          ...(data.livestockOptions !== undefined && {
            livestockOptions: data.livestockOptions && data.livestockOptions.length > 0 ? (data.livestockOptions as any) : null
          }),
          ...(data.badge !== undefined && { badge: data.badge ? data.badge.trim() : 'Special Package' }),
          ...(data.image !== undefined && { image: data.image.trim() }),
          ...(data.featured !== undefined && { featured: Boolean(data.featured) }),
          totalSlots,
          availableSlots,
          isOutOfStock
        }
      });

      return this.formatPackageRow(updated);
    } catch (e) {
      console.error('Error updating package:', e);
      return null;
    }
  }

  public static async updatePackageSlots(
    id: string,
    availableSlots: number,
    totalSlots?: number
  ): Promise<PreMadePackage | null> {
    try {
      const db = prisma as any;
      const existing = await db.package.findFirst({
        where: { id: { equals: id, mode: 'insensitive' } }
      });
      if (!existing) return null;

      const newAvailable = Math.max(0, Number(availableSlots));
      const newTotal = totalSlots !== undefined ? Math.max(newAvailable, Number(totalSlots)) : (existing.totalSlots || 10);
      const isOutOfStock = newAvailable <= 0;

      const updated = await db.package.update({
        where: { id: existing.id },
        data: {
          availableSlots: newAvailable,
          totalSlots: newTotal,
          isOutOfStock
        }
      });

      return this.formatPackageRow(updated);
    } catch (e) {
      console.error('Error updating package slots:', e);
      return null;
    }
  }

  public static async deletePackage(id: string): Promise<boolean> {
    try {
      const db = prisma as any;
      const existing = await db.package.findFirst({
        where: { id: { equals: id, mode: 'insensitive' } }
      });
      if (!existing) return false;
      await db.package.delete({
        where: { id: existing.id }
      });
      return true;
    } catch {
      return false;
    }
  }

  // ==================== ORDERS & RESERVATIONS ====================
  private static formatOrder(o: any): Order {
    return {
      ...o,
      animalType: o.animalType || undefined,
      status: o.status as Order['status'],
      userId: o.userId || undefined,
      customerEmail: o.customerEmail || undefined,
      deliveryLocation: o.deliveryLocation || undefined,
      isDelivery: Boolean(o.isDelivery),
      deliveryAddress: o.deliveryAddress || o.deliveryLocation || undefined,
      deliveryLatitude: o.deliveryLatitude !== null && o.deliveryLatitude !== undefined ? Number(o.deliveryLatitude) : undefined,
      deliveryLongitude: o.deliveryLongitude !== null && o.deliveryLongitude !== undefined ? Number(o.deliveryLongitude) : undefined,
      pickupAddress: o.pickupAddress || undefined,
      pickupLatitude: o.pickupLatitude !== null && o.pickupLatitude !== undefined ? Number(o.pickupLatitude) : undefined,
      pickupLongitude: o.pickupLongitude !== null && o.pickupLongitude !== undefined ? Number(o.pickupLongitude) : undefined,
      distanceKm: o.distanceKm !== null && o.distanceKm !== undefined ? Number(o.distanceKm) : undefined,
      distanceCategory: o.distanceCategory || undefined,
      vehicleType: o.vehicleType || undefined,
      vehicleName: o.vehicleName || undefined,
      deliveryFee: o.deliveryFee !== null && o.deliveryFee !== undefined ? Number(o.deliveryFee) : 0,
      estimatedDurationMinutes: o.estimatedDurationMinutes !== null && o.estimatedDurationMinutes !== undefined ? Number(o.estimatedDurationMinutes) : undefined,
      deliveryApprovedAt: o.deliveryApprovedAt ? o.deliveryApprovedAt.toISOString() : undefined,
      deliveryApprovedBy: o.deliveryApprovedBy || undefined,
      animalId: o.animalId || undefined,
      animalBreed: o.animalBreed || undefined,
      animalPrice: o.animalPrice !== null ? Number(o.animalPrice) : undefined,
      isPackage: Boolean(o.isPackage),
      packageName: o.packageName || undefined,
      packageDetails: o.packageDetails || undefined,
      isReservation: Boolean(o.isReservation),
      depositAmount: o.depositAmount !== null ? Number(o.depositAmount) : undefined,
      remainingAmount: o.remainingAmount !== null ? Number(o.remainingAmount) : undefined,
      finalPaymentSlipUrl: o.finalPaymentSlipUrl ? `/api/orders/${o.id}/receipt-file?type=final` : undefined,
      finalPaymentMethod: o.finalPaymentMethod || undefined,
      finalTransactionRef: o.finalTransactionRef || undefined,
      finalVerifiedAt: o.finalVerifiedAt ? o.finalVerifiedAt.toISOString() : undefined,
      finalVerifiedBy: o.finalVerifiedBy || undefined,
      bankAccountId: o.bankAccountId || undefined,
      paymentSlipUrl: o.paymentSlipUrl ? `/api/orders/${o.id}/receipt-file?type=initial` : undefined,
      transactionReference: o.transactionReference || undefined,
      customerNotes: o.customerNotes || undefined,
      adminNotes: o.adminNotes || undefined,
      verifiedAt: o.verifiedAt ? o.verifiedAt.toISOString() : undefined,
      verifiedBy: o.verifiedBy || undefined,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString()
    };
  }

  public static async getOrders(): Promise<Order[]> {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' }
    });
    return orders.map(this.formatOrder);
  }

  public static async getOrdersByUserId(userId: string, phone?: string): Promise<Order[]> {
    const normalizedPhone = phone ? normalizeEthiopianPhone(phone) : undefined;

    // Security & auto-claim: Automatically attach any unlinked guest orders placed with this phone to the user
    if (userId && normalizedPhone) {
      await this.claimGuestOrdersByPhone(userId, normalizedPhone);
    }

    const whereConditions: any[] = [{ userId }];
    if (normalizedPhone) {
      whereConditions.push({ customerPhone: normalizedPhone, userId: null });
    }
    const orders = await prisma.order.findMany({
      where: {
        OR: whereConditions
      },
      orderBy: { createdAt: 'desc' }
    });
    return orders.map(this.formatOrder);
  }

  public static async getReservations(userId?: string, phone?: string): Promise<Order[]> {
    const normalizedPhone = phone ? normalizeEthiopianPhone(phone) : undefined;

    if (userId && normalizedPhone) {
      await this.claimGuestOrdersByPhone(userId, normalizedPhone);
    }

    const userOrPhoneConditions: any[] = [];
    if (userId) userOrPhoneConditions.push({ userId });
    if (normalizedPhone) userOrPhoneConditions.push({ customerPhone: normalizedPhone, userId: null });

    const orders = await prisma.order.findMany({
      where: {
        isReservation: true,
        ...(userOrPhoneConditions.length > 0 ? { OR: userOrPhoneConditions } : {})
      },
      orderBy: { createdAt: 'desc' }
    });
    return orders.map(this.formatOrder);
  }

  public static async getDirectOrders(userId?: string, phone?: string): Promise<Order[]> {
    const normalizedPhone = phone ? normalizeEthiopianPhone(phone) : undefined;

    if (userId && normalizedPhone) {
      await this.claimGuestOrdersByPhone(userId, normalizedPhone);
    }

    const userOrPhoneConditions: any[] = [];
    if (userId) userOrPhoneConditions.push({ userId });
    if (normalizedPhone) userOrPhoneConditions.push({ customerPhone: normalizedPhone, userId: null });

    const orders = await prisma.order.findMany({
      where: {
        isReservation: false,
        ...(userOrPhoneConditions.length > 0 ? { OR: userOrPhoneConditions } : {})
      },
      orderBy: { createdAt: 'desc' }
    });
    return orders.map(this.formatOrder);
  }

  public static async getOrderById(id: string): Promise<Order | null> {
    const order = await prisma.order.findFirst({
      where: { id: { equals: id, mode: 'insensitive' } }
    });
    if (!order) return null;
    return this.formatOrder(order);
  }

  public static async createOrder(orderData: Partial<Order>): Promise<{ order: Order; notification: AdminNotification; animal: Animal | null }> {
    return await prisma.$transaction(async (tx) => {
      const isReservation = Boolean(orderData.isReservation);
      const isDeliveryEffective = !isReservation && Boolean(orderData.isDelivery);
      const totalAmount = Number(orderData.totalAmount);
      const depositAmount = isReservation ? totalAmount * 0.5 : null;
      const remainingAmount = isReservation ? totalAmount * 0.5 : 0;
      const status = isReservation ? 'reservation_pending' : (orderData.status || 'pending_verification');

      // 1. Concurrency-Safe Animal Inventory Check & Atomic Lock/Update
      let updatedAnimal: Animal | null = null;
      if (orderData.animalId) {
        const existingAnimal = await tx.animal.findFirst({
          where: { id: { equals: orderData.animalId, mode: 'insensitive' } }
        });

        if (!existingAnimal) {
          throw new Error(`Animal "${orderData.animalId}" was not found.`);
        }

        const currentQty = existingAnimal.quantity ?? 1;
        if (existingAnimal.status === 'sold' || existingAnimal.status === 'reserved' || currentQty <= 0) {
          throw new Error(`Animal "${existingAnimal.breed}" (${existingAnimal.id}) is no longer available. It was already reserved or purchased.`);
        }

        if (isReservation) {
          // 50% reservation: atomically lock status to 'reserved' if single-stock (quantity <= 1)
          const updatedRows: any[] = await (tx as any).$queryRawUnsafe(
            `UPDATE "Animal"
             SET "status" = CASE WHEN "quantity" <= 1 THEN 'reserved' ELSE "status" END
             WHERE "id" = $1 AND "status" = 'available' AND "quantity" > 0
             RETURNING *`,
            existingAnimal.id
          );

          if (!updatedRows || updatedRows.length === 0) {
            throw new Error(`Animal "${existingAnimal.breed}" (${existingAnimal.id}) is no longer available. It was just reserved or purchased by another customer.`);
          }

          const fresh = updatedRows[0];
          updatedAnimal = {
            ...fresh,
            images: normalizeAnimalImages(fresh.images),
            type: fresh.type as Animal['type'],
            gender: fresh.gender as Animal['gender'],
            status: fresh.status as Animal['status'],
            video: fresh.video || undefined,
            createdAt: fresh.createdAt instanceof Date ? fresh.createdAt.toISOString() : fresh.createdAt
          };
        } else {
          // Direct 100% purchase: atomically decrement quantity and set status = 'sold' if 0
          const updatedRows: any[] = await (tx as any).$queryRawUnsafe(
            `UPDATE "Animal"
             SET "quantity" = "quantity" - 1,
                 "status" = CASE WHEN "quantity" - 1 <= 0 THEN 'sold' ELSE "status" END
             WHERE "id" = $1 AND "status" = 'available' AND "quantity" > 0
             RETURNING *`,
            existingAnimal.id
          );

          if (!updatedRows || updatedRows.length === 0) {
            throw new Error(`Animal "${existingAnimal.breed}" (${existingAnimal.id}) is no longer available. It was just purchased by another customer.`);
          }

          const fresh = updatedRows[0];
          updatedAnimal = {
            ...fresh,
            images: normalizeAnimalImages(fresh.images),
            type: fresh.type as Animal['type'],
            gender: fresh.gender as Animal['gender'],
            status: fresh.status as Animal['status'],
            video: fresh.video || undefined,
            createdAt: fresh.createdAt instanceof Date ? fresh.createdAt.toISOString() : fresh.createdAt
          };

          if (fresh.quantity === 0) {
            try {
              await tx.adminNotification.create({
                data: {
                  id: `NOTIF-${Date.now().toString().slice(-6)}`,
                  type: 'OUT_OF_STOCK',
                  title: '🏷️ Animal Sold',
                  message: `Animal "${existingAnimal.breed}" (${existingAnimal.id}) was purchased and is now marked as SOLD!`,
                  orderId: orderData.id || undefined,
                  read: false,
                  createdAt: new Date()
                }
              });
            } catch {
              // Ignore notification creation failure
            }
          }
        }
      }

      // 2. Concurrency-Safe Package Slots Decrement
      if (orderData.isPackage || orderData.packageName) {
        try {
          const db = tx as any;
          let pkgToUpdate = null;
          const details = orderData.packageDetails as any;
          if (details?.preMadeId) {
            pkgToUpdate = await db.package.findFirst({
              where: { id: { equals: details.preMadeId, mode: 'insensitive' } }
            });
          }
          if (!pkgToUpdate && orderData.packageName) {
            pkgToUpdate = await db.package.findFirst({
              where: { name: { equals: orderData.packageName, mode: 'insensitive' } }
            });
          }

          if (pkgToUpdate) {
            const updatePkgRes = await db.package.updateMany({
              where: {
                id: pkgToUpdate.id,
                availableSlots: { gt: 0 }
              },
              data: {
                availableSlots: { decrement: 1 }
              }
            });

            if (updatePkgRes.count === 0) {
              throw new Error(`Celebration package "${pkgToUpdate.name}" is completely sold out.`);
            }

            const freshPkg = await db.package.findUnique({ where: { id: pkgToUpdate.id } });
            if (freshPkg && freshPkg.availableSlots <= 0) {
              await db.package.update({
                where: { id: freshPkg.id },
                data: { isOutOfStock: true }
              });

              await tx.adminNotification.create({
                data: {
                  id: `NOTIF-${Date.now().toString().slice(-6)}`,
                  type: 'OUT_OF_STOCK',
                  title: '⚠️ Package Out of Stock',
                  message: `Package "${freshPkg.name}" has reached 0 available slots and is now completely SOLD OUT / Out of Stock!`,
                  orderId: orderData.id || undefined,
                  read: false,
                  createdAt: new Date()
                }
              });
            }
          }
        } catch (pkgErr: any) {
          if (pkgErr.message?.includes('sold out')) {
            throw pkgErr;
          }
          console.error('Package slot update error:', pkgErr);
        }
      }

      // 3. Create Order
      const createdOrder = await tx.order.create({
        data: {
          id: orderData.id || `ORD-${Date.now().toString().slice(-6)}`,
          userId: orderData.userId || null,
          customerName: orderData.customerName || 'Valued Customer',
          customerPhone: normalizeEthiopianPhone(orderData.customerPhone || ''),
          customerEmail: orderData.customerEmail || null,
          deliveryLocation: isDeliveryEffective ? (orderData.deliveryLocation || orderData.deliveryAddress || null) : 'Reservation - Delivery arranged on final payment',
          
          isDelivery: isDeliveryEffective,
          deliveryAddress: isDeliveryEffective ? (orderData.deliveryAddress || orderData.deliveryLocation || null) : 'Reservation - Delivery arranged on final payment',
          deliveryLatitude: isDeliveryEffective && orderData.deliveryLatitude !== undefined ? Number(orderData.deliveryLatitude) : null,
          deliveryLongitude: isDeliveryEffective && orderData.deliveryLongitude !== undefined ? Number(orderData.deliveryLongitude) : null,
          pickupAddress: orderData.pickupAddress || null,
          pickupLatitude: isDeliveryEffective && orderData.pickupLatitude !== undefined ? Number(orderData.pickupLatitude) : null,
          pickupLongitude: isDeliveryEffective && orderData.pickupLongitude !== undefined ? Number(orderData.pickupLongitude) : null,
          distanceKm: isDeliveryEffective && orderData.distanceKm !== undefined ? Number(orderData.distanceKm) : null,
          distanceCategory: isDeliveryEffective ? (orderData.distanceCategory || null) : null,
          vehicleType: isDeliveryEffective ? (orderData.vehicleType || null) : null,
          vehicleName: isDeliveryEffective ? (orderData.vehicleName || null) : null,
          deliveryFee: isDeliveryEffective ? Number(orderData.deliveryFee || 0) : 0,
          estimatedDurationMinutes: isDeliveryEffective && orderData.estimatedDurationMinutes !== undefined ? Number(orderData.estimatedDurationMinutes) : null,
          
          animalId: orderData.animalId || null,
          animalBreed: orderData.animalBreed || null,
          animalType: orderData.animalType || null,
          animalPrice: orderData.animalPrice !== undefined ? Number(orderData.animalPrice) : null,
          
          isPackage: Boolean(orderData.isPackage),
          packageName: orderData.packageName || null,
          packageDetails: orderData.packageDetails || null,
          
          isReservation,
          depositAmount,
          remainingAmount,
          finalPaymentSlipUrl: null,

          selectedServices: orderData.selectedServices || [],
          servicesFee: Number(orderData.servicesFee || 0),
          totalAmount,
          paymentMethod: orderData.paymentMethod || 'Telebirr',
          bankAccountId: orderData.bankAccountId || null,
          paymentSlipUrl: orderData.paymentSlipUrl || null,
          transactionReference: orderData.transactionReference || null,
          customerNotes: orderData.customerNotes || null,
          status,
          adminNotes: orderData.adminNotes || null,
          createdAt: orderData.createdAt ? new Date(orderData.createdAt) : new Date(),
          updatedAt: orderData.updatedAt ? new Date(orderData.updatedAt) : new Date()
        }
      });

      // 4. Create Notification
      const isMeatByKg = Boolean((orderData as any).isMeatByKg || (orderData as any).packageDetails?.isMeatByKg);
      let notifType = isReservation ? 'NEW_RESERVATION_DEPOSIT' : 'NEW_ORDER_SLIP';
      let notifTitle = isReservation ? '🛡️ New 50% Reservation Deposit Slip' : '📦 New Payment Slip Uploaded';
      if (isMeatByKg) {
        notifType = 'NEW_MEAT_ORDER';
        notifTitle = '🥩 New Raw Meat (Ox/Beef) Order';
      }
      const customerPhoneStr = orderData.customerPhone ? ` [📞 ${orderData.customerPhone}]` : '';
      const notifMsg = isMeatByKg
        ? `${orderData.customerName}${customerPhoneStr} ordered ${orderData.animalBreed || 'Raw Beef by KG'} (${totalAmount.toLocaleString()} ETB). Please inspect the payment slip and approve.`
        : isReservation
        ? `${orderData.customerName}${customerPhoneStr} uploaded a 50% reservation deposit (${(depositAmount || totalAmount * 0.5).toLocaleString()} ETB of ${totalAmount.toLocaleString()} ETB) for ${orderData.packageName || orderData.animalBreed || 'Order'}.`
        : `${orderData.customerName}${customerPhoneStr} uploaded a payment slip for ${orderData.packageName || orderData.animalBreed || 'Order'} - ${totalAmount.toLocaleString()} ETB.`;

      const notif = await tx.adminNotification.create({
        data: {
          id: `NOTIF-${Date.now().toString().slice(-6)}`,
          type: notifType,
          title: notifTitle,
          message: notifMsg,
          orderId: createdOrder.id,
          read: false,
          createdAt: new Date()
        }
      });

      const formattedOrder = PostgresDB.formatOrder(createdOrder);
      const formattedNotification: AdminNotification = {
        ...notif,
        type: notif.type as AdminNotification['type'],
        orderId: notif.orderId || undefined,
        createdAt: notif.createdAt.toISOString()
      };

      return { order: formattedOrder, notification: formattedNotification, animal: updatedAnimal };
    });
  }

  // Customer uploads the 2nd slip (remaining 50% balance + delivery if chosen)
  public static async submitFinalPayment(
    orderId: string,
    finalSlipUrl: string,
    paymentMethod?: string,
    transactionRef?: string,
    deliveryData?: {
      isDelivery?: boolean;
      deliveryLocation?: string;
      deliveryAddress?: string;
      deliveryLatitude?: number;
      deliveryLongitude?: number;
      vehicleType?: string;
      vehicleName?: string;
      deliveryFee?: number;
      distanceKm?: number;
      distanceCategory?: string;
      customerNotes?: string;
    }
  ): Promise<{ order: Order; notification: AdminNotification } | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const wantsDelivery = Boolean(
      deliveryData?.isDelivery === true ||
      (deliveryData?.isDelivery as any) === 'true'
    );
    const parsedFee = wantsDelivery ? (Number(deliveryData?.deliveryFee) || 0) : 0;

    const updatePayload: any = {
      finalPaymentSlipUrl: finalSlipUrl,
      finalPaymentMethod: paymentMethod || existing.paymentMethod,
      finalTransactionRef: transactionRef || null,
      status: 'final_payment_pending',
      updatedAt: new Date()
    };

    if (wantsDelivery) {
      updatePayload.isDelivery = true;
      updatePayload.deliveryLocation = deliveryData?.deliveryAddress || deliveryData?.deliveryLocation || existing.deliveryLocation;
      updatePayload.deliveryAddress = deliveryData?.deliveryAddress || deliveryData?.deliveryLocation || existing.deliveryAddress;
      if (deliveryData?.deliveryLatitude !== undefined && !isNaN(Number(deliveryData.deliveryLatitude))) {
        updatePayload.deliveryLatitude = Number(deliveryData.deliveryLatitude);
      }
      if (deliveryData?.deliveryLongitude !== undefined && !isNaN(Number(deliveryData.deliveryLongitude))) {
        updatePayload.deliveryLongitude = Number(deliveryData.deliveryLongitude);
      }
      if (deliveryData?.vehicleType) updatePayload.vehicleType = deliveryData.vehicleType;
      if (deliveryData?.vehicleName) updatePayload.vehicleName = deliveryData.vehicleName;
      updatePayload.deliveryFee = parsedFee;
      if (deliveryData?.distanceKm !== undefined && !isNaN(Number(deliveryData.distanceKm))) {
        updatePayload.distanceKm = Number(deliveryData.distanceKm);
      }
      if (deliveryData?.distanceCategory) updatePayload.distanceCategory = deliveryData.distanceCategory;
      if (parsedFee > 0) {
        updatePayload.totalAmount = existing.totalAmount + parsedFee;
      }
    } else {
      updatePayload.isDelivery = false;
      updatePayload.deliveryFee = 0;
      updatePayload.deliveryLocation = 'Self Pickup from Arat Kilo Livestock Facility';
      updatePayload.deliveryAddress = 'Self Pickup from Arat Kilo Livestock Facility';
    }

    if (deliveryData?.customerNotes) {
      updatePayload.customerNotes = existing.customerNotes
        ? `${existing.customerNotes}\n[Final Step Note]: ${deliveryData.customerNotes}`
        : deliveryData.customerNotes;
    }

    const updatedOrder = await prisma.order.update({
      where: { id: existing.id },
      data: updatePayload
    });

    const deliveryNote = updatedOrder.isDelivery
      ? ` with Doorstep Delivery (${updatedOrder.vehicleName || updatedOrder.vehicleType || 'Vehicle'}, Fee: ${(updatedOrder.deliveryFee || 0).toLocaleString()} ETB)`
      : ` (Hub Pickup)`;

    const totalPaidNow = (updatedOrder.remainingAmount || 0) + (updatedOrder.deliveryFee || 0);
    const customerPhoneStr = updatedOrder.customerPhone ? ` [📞 ${updatedOrder.customerPhone}]` : '';
    const notif = await prisma.adminNotification.create({
      data: {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        type: 'FINAL_PAYMENT_SLIP',
        title: '💳 Final Balance Payment Slip Uploaded',
        message: `${updatedOrder.customerName}${customerPhoneStr} submitted the final payment (${totalPaidNow.toLocaleString()} ETB)${deliveryNote} for Reservation ${updatedOrder.id}.`,
        orderId: updatedOrder.id,
        read: false,
        createdAt: new Date()
      }
    });

    return {
      order: this.formatOrder(updatedOrder),
      notification: {
        ...notif,
        type: notif.type as AdminNotification['type'],
        orderId: notif.orderId || undefined,
        createdAt: notif.createdAt.toISOString()
      }
    };
  }

  // Admin approves 50% reservation deposit -> status becomes 'reserved'
  public static async verifyReservation(
    orderId: string,
    adminName: string,
    adminNotes?: string
  ): Promise<{ order: Order; animal: Animal | null; notification: AdminNotification } | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const updatedOrder = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: 'reserved',
        verifiedAt: new Date(),
        verifiedBy: adminName,
        ...(adminNotes && { adminNotes }),
        updatedAt: new Date()
      }
    });

    let updatedAnimal: Animal | null = null;
    if (existing.animalId) {
      const existingAnimal = await prisma.animal.findFirst({
        where: { id: { equals: existing.animalId, mode: 'insensitive' } }
      });
      if (existingAnimal) {
        const res = await prisma.animal.update({
          where: { id: existingAnimal.id },
          data: { status: 'reserved' }
        });
        updatedAnimal = {
          ...res,
          type: res.type as Animal['type'],
          gender: res.gender as Animal['gender'],
          status: res.status as Animal['status'],
          video: res.video || undefined,
          createdAt: res.createdAt.toISOString()
        };
      }
    }

    const notif = await prisma.adminNotification.create({
      data: {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        type: 'RESERVATION_APPROVED',
        title: '🛡️ Reservation Approved & Confirmed',
        message: `Reservation ${updatedOrder.id} (${updatedOrder.packageName || updatedOrder.animalBreed}) deposit verified by ${adminName}. Item locked for customer.`,
        orderId: updatedOrder.id,
        read: false,
        createdAt: new Date()
      }
    });

    return {
      order: this.formatOrder(updatedOrder),
      animal: updatedAnimal,
      notification: {
        ...notif,
        type: notif.type as AdminNotification['type'],
        orderId: notif.orderId || undefined,
        createdAt: notif.createdAt.toISOString()
      }
    };
  }

  // Admin approves final remaining payment -> status becomes 'completed' & animal marked 'sold'
  public static async verifyFinalPayment(
    orderId: string,
    adminName: string,
    adminNotes?: string
  ): Promise<{ order: Order; animal: Animal | null; notification: AdminNotification } | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const updatedOrder = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: 'verified',
        finalVerifiedAt: new Date(),
        finalVerifiedBy: adminName,
        ...(adminNotes && { adminNotes }),
        updatedAt: new Date()
      }
    });

    let updatedAnimal: Animal | null = null;
    if (existing.animalId) {
      const existingAnimal = await prisma.animal.findFirst({
        where: { id: { equals: existing.animalId, mode: 'insensitive' } }
      });
      if (existingAnimal) {
        const currentQty = existingAnimal.quantity ?? 1;
        const newQty = Math.max(0, currentQty - 1);
        const newStatus = newQty === 0 ? 'sold' : 'available';

        const res = await prisma.animal.update({
          where: { id: existingAnimal.id },
          data: {
            quantity: newQty,
            status: newStatus
          }
        });

        if (newQty === 0) {
          await prisma.adminNotification.create({
            data: {
              id: `NOTIF-${Date.now().toString().slice(-6)}`,
              type: 'OUT_OF_STOCK',
              title: '⚠️ Animal Out of Stock',
              message: `Animal "${existingAnimal.breed}" (${existingAnimal.id}) has reached 0 available stock and is now marked as SOLD OUT!`,
              orderId: updatedOrder.id,
              read: false,
              createdAt: new Date()
            }
          });
        }

        updatedAnimal = {
          ...res,
          type: res.type as Animal['type'],
          gender: res.gender as Animal['gender'],
          status: res.status as Animal['status'],
          video: res.video || undefined,
          createdAt: res.createdAt.toISOString()
        };
      }
    }

    const notif = await prisma.adminNotification.create({
      data: {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        type: 'PAYMENT_VERIFIED',
        title: '🎉 Reservation Fully Paid & Completed',
        message: `Order ${updatedOrder.id} for ${updatedOrder.packageName || updatedOrder.animalBreed} has been fully settled and marked as SOLD by ${adminName}.`,
        orderId: updatedOrder.id,
        read: false,
        createdAt: new Date()
      }
    });

    return {
      order: this.formatOrder(updatedOrder),
      animal: updatedAnimal,
      notification: {
        ...notif,
        type: notif.type as AdminNotification['type'],
        orderId: notif.orderId || undefined,
        createdAt: notif.createdAt.toISOString()
      }
    };
  }

  // Standard 100% full payment verification
  public static async verifyOrder(orderId: string, adminName: string, adminNotes?: string): Promise<{ order: Order; animal: Animal | null; notification: AdminNotification } | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const targetStatus = 'verified';

    const updatedOrder = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: targetStatus,
        verifiedAt: new Date(),
        verifiedBy: adminName,
        ...(adminNotes && { adminNotes }),
        updatedAt: new Date()
      }
    });

    // Reduce animal stock or mark as sold
    let updatedAnimal: Animal | null = null;
    if (existing.animalId) {
      const existingAnimal = await prisma.animal.findFirst({
        where: { id: { equals: existing.animalId, mode: 'insensitive' } }
      });

      if (existingAnimal) {
        const currentQty = existingAnimal.quantity ?? 1;
        const newQty = Math.max(0, currentQty - 1);
        const newStatus = newQty === 0 ? 'sold' : 'available';

        const res = await prisma.animal.update({
          where: { id: existingAnimal.id },
          data: {
            quantity: newQty,
            status: newStatus
          }
        });

        if (newQty === 0) {
          await prisma.adminNotification.create({
            data: {
              id: `NOTIF-${Date.now().toString().slice(-6)}`,
              type: 'OUT_OF_STOCK',
              title: '⚠️ Animal Out of Stock',
              message: `Animal "${existingAnimal.breed}" (${existingAnimal.id}) has reached 0 available stock and is now marked as SOLD OUT!`,
              orderId: updatedOrder.id,
              read: false,
              createdAt: new Date()
            }
          });
        }

        updatedAnimal = {
          ...res,
          type: res.type as Animal['type'],
          gender: res.gender as Animal['gender'],
          status: res.status as Animal['status'],
          video: res.video || undefined,
          createdAt: res.createdAt.toISOString()
        };
      }
    }

    const notif = await prisma.adminNotification.create({
      data: {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        type: 'PAYMENT_VERIFIED',
        title: 'Order Payment Verified',
        message: `Order ${updatedOrder.id} for ${updatedOrder.packageName || updatedOrder.animalBreed} has been verified and marked as SOLD by ${adminName}.`,
        orderId: updatedOrder.id,
        read: false,
        createdAt: new Date()
      }
    });

    return {
      order: this.formatOrder(updatedOrder),
      animal: updatedAnimal,
      notification: {
        ...notif,
        type: notif.type as AdminNotification['type'],
        orderId: notif.orderId || undefined,
        createdAt: notif.createdAt.toISOString()
      }
    };
  }

  // Admin approves delivery & dispatches vehicle -> status becomes 'delivery_pending' or 'delivered'
  public static async approveDelivery(
    orderId: string,
    adminName: string,
    targetStatus: 'delivery_pending' | 'delivered' = 'delivery_pending',
    adminNotes?: string
  ): Promise<{ order: Order; notification: AdminNotification } | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const isDelivered = targetStatus === 'delivered';
    const updatedOrder = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: targetStatus,
        ...(targetStatus === 'delivery_pending' ? {
          deliveryApprovedAt: new Date(),
          deliveryApprovedBy: adminName,
        } : {}),
        ...(targetStatus === 'delivered' ? {
          deliveredAt: new Date(),
        } : {}),
        ...(adminNotes && { adminNotes }),
        updatedAt: new Date()
      }
    });

    const notif = await prisma.adminNotification.create({
      data: {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        type: 'GENERAL',
        title: isDelivered ? '🚚 Delivery Completed' : '🚚 Delivery Approved & Dispatched',
        message: `Order ${updatedOrder.id} delivery to ${updatedOrder.deliveryAddress || 'customer address'} was ${isDelivered ? 'marked as DELIVERED' : 'APPROVED & DISPATCHED'} by ${adminName}.`,
        orderId: updatedOrder.id,
        read: false,
        createdAt: new Date()
      }
    });

    return {
      order: this.formatOrder(updatedOrder),
      notification: {
        ...notif,
        type: notif.type as AdminNotification['type'],
        orderId: notif.orderId || undefined,
        createdAt: notif.createdAt.toISOString()
      }
    };
  }

  // Admin updates hub pickup status: 'pickup_ready' or 'completed'
  public static async updatePickupStatus(
    orderId: string,
    adminName: string,
    targetStatus: 'pickup_ready' | 'completed' = 'pickup_ready',
    adminNotes?: string
  ): Promise<{ order: Order; notification: AdminNotification } | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const isCompleted = targetStatus === 'completed';
    const updatedOrder = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: targetStatus,
        ...(isCompleted ? { deliveredAt: new Date() } : {}),
        ...(adminNotes && { adminNotes }),
        updatedAt: new Date()
      }
    });

    const notif = await prisma.adminNotification.create({
      data: {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        type: 'GENERAL',
        title: isCompleted ? '🤝 Livestock Picked Up & Completed' : '📦 Order Ready for Hub Pickup',
        message: `Order ${updatedOrder.id} (${updatedOrder.packageName || updatedOrder.animalBreed}) was marked as ${isCompleted ? 'PICKED UP & COMPLETED' : 'READY FOR HUB PICKUP'} by ${adminName}.`,
        orderId: updatedOrder.id,
        read: false,
        createdAt: new Date()
      }
    });

    return {
      order: this.formatOrder(updatedOrder),
      notification: {
        ...notif,
        type: notif.type as AdminNotification['type'],
        orderId: notif.orderId || undefined,
        createdAt: notif.createdAt.toISOString()
      }
    };
  }

  public static async rejectOrder(orderId: string, reason: string): Promise<{ order: Order; animal: Animal | null; notification: AdminNotification } | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const updatedOrder = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: 'rejected',
        adminNotes: reason,
        updatedAt: new Date()
      }
    });

    let updatedAnimal: Animal | null = null;
    if (existing.animalId) {
      const existingAnimal = await prisma.animal.findFirst({
        where: { id: { equals: existing.animalId, mode: 'insensitive' } }
      });

      if (existingAnimal && existingAnimal.status === 'reserved') {
        const res = await prisma.animal.update({
          where: { id: existingAnimal.id },
          data: { status: 'available' }
        });
        updatedAnimal = {
          ...res,
          type: res.type as Animal['type'],
          gender: res.gender as Animal['gender'],
          status: res.status as Animal['status'],
          video: res.video || undefined,
          createdAt: res.createdAt.toISOString()
        };
      }
    }

    // Restore package slot if package was rejected
    if (existing.isPackage || existing.packageName) {
      try {
        const db = prisma as any;
        let pkgToRestore = null;
        const details = existing.packageDetails as any;
        if (details?.preMadeId) {
          pkgToRestore = await db.package.findFirst({
            where: { id: { equals: details.preMadeId, mode: 'insensitive' } }
          });
        }
        if (!pkgToRestore && existing.packageName) {
          pkgToRestore = await db.package.findFirst({
            where: { name: { equals: existing.packageName, mode: 'insensitive' } }
          });
        }

        if (pkgToRestore) {
          const curAvail = Number(pkgToRestore.availableSlots ?? 0);
          const totalS = Number(pkgToRestore.totalSlots ?? 10);
          const restored = Math.min(totalS, curAvail + 1);
          await db.package.update({
            where: { id: pkgToRestore.id },
            data: {
              availableSlots: restored,
              isOutOfStock: restored <= 0
            }
          });
        }
      } catch (e) {
        console.error('Failed to restore package slots on reject:', e);
      }
    }

    const notif = await prisma.adminNotification.create({
      data: {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        type: 'ORDER_REJECTED',
        title: 'Order Slip Rejected',
        message: `Order ${updatedOrder.id} was rejected. Reason: ${reason}`,
        orderId: updatedOrder.id,
        read: false,
        createdAt: new Date()
      }
    });

    return {
      order: this.formatOrder(updatedOrder),
      animal: updatedAnimal,
      notification: {
        ...notif,
        type: notif.type as AdminNotification['type'],
        orderId: notif.orderId || undefined,
        createdAt: notif.createdAt.toISOString()
      }
    };
  }

  // Generic Order Status Update (e.g., 'delivery_pending', 'delivered')
  public static async updateOrderStatus(
    orderId: string,
    status: string,
    adminNotes?: string
  ): Promise<Order | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status,
        ...(adminNotes && { adminNotes }),
        updatedAt: new Date()
      }
    });

    return this.formatOrder(updated);
  }

  // Clear Receipt Slip from an Order
  public static async clearOrderReceipt(
    orderId: string,
    receiptType: 'initial' | 'final' | 'all' = 'all'
  ): Promise<Order | null> {
    const existing = await prisma.order.findFirst({
      where: { id: { equals: orderId, mode: 'insensitive' } }
    });
    if (!existing) return null;

    const dataToUpdate: any = { updatedAt: new Date() };

    if (receiptType === 'initial' || receiptType === 'all') {
      tryDeleteSlipFile(existing.paymentSlipUrl);
      dataToUpdate.paymentSlipUrl = null;
    }
    if (receiptType === 'final' || receiptType === 'all') {
      tryDeleteSlipFile(existing.finalPaymentSlipUrl);
      dataToUpdate.finalPaymentSlipUrl = null;
    }

    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: dataToUpdate
    });

    return this.formatOrder(updated);
  }

  // Clear Receipts in Bulk (e.g. for rejected orders or all)
  public static async clearAllReceipts(statusFilter?: string): Promise<number> {
    const whereClause: any = {
      OR: [
        { paymentSlipUrl: { not: null } },
        { finalPaymentSlipUrl: { not: null } }
      ]
    };

    if (statusFilter && statusFilter !== 'all') {
      whereClause.status = statusFilter;
    }

    const matchingOrders = await prisma.order.findMany({
      where: whereClause,
      select: { id: true, paymentSlipUrl: true, finalPaymentSlipUrl: true }
    });

    for (const ord of matchingOrders) {
      tryDeleteSlipFile(ord.paymentSlipUrl);
      tryDeleteSlipFile(ord.finalPaymentSlipUrl);
    }

    const updateRes = await prisma.order.updateMany({
      where: whereClause,
      data: {
        paymentSlipUrl: null,
        finalPaymentSlipUrl: null,
        updatedAt: new Date()
      }
    });

    return updateRes.count;
  }

  // ==================== NOTIFICATIONS ====================
  public static async getNotifications(): Promise<AdminNotification[]> {
    const notifs = await prisma.adminNotification.findMany({
      orderBy: { createdAt: 'desc' }
    });
    return notifs.map(n => ({
      ...n,
      type: n.type as AdminNotification['type'],
      orderId: n.orderId || undefined,
      createdAt: n.createdAt.toISOString()
    }));
  }

  public static async markNotificationRead(id: string): Promise<boolean> {
    try {
      await prisma.adminNotification.update({
        where: { id },
        data: { read: true }
      });
      return true;
    } catch {
      return false;
    }
  }

  public static async markAllNotificationsRead(): Promise<void> {
    await prisma.adminNotification.updateMany({
      data: { read: true }
    });
  }

  // ==================== BANK ACCOUNTS & SETTINGS ====================
  public static async getBankAccounts(): Promise<BankAccount[]> {
    const accounts = await prisma.bankAccount.findMany({
      orderBy: { createdAt: 'asc' }
    });
    return accounts.map(a => ({
      ...a,
      instructions: a.instructions || undefined,
      qrCode: a.qrCode || undefined,
      createdAt: a.createdAt.toISOString()
    }));
  }

  public static async getSettings() {
    const settings = await prisma.setting.findMany();
    const map: Record<string, string> = {};
    for (const s of settings) {
      map[s.key] = s.value;
    }
    return {
      businessName: map.businessName || 'Jonny Livestock',
      phone: map.phone || '+251910194903',
      displayPhone: map.displayPhone || '+251 910 194 903',
      whatsapp: map.whatsapp || '251910194903',
      telegram: map.telegram || 'jonnylivestock',
      email: map.email || 'info@jonnylivestock.com',
      location: map.location || 'Addis Ababa & Bishoftu, Ethiopia',
      currency: map.currency || 'ETB'
    };
  }

  // ==================== RAW MEAT PRICING ====================
  public static async getRawMeatPricing() {
    try {
      const setting = await prisma.setting.findUnique({
        where: { key: 'raw_meat_pricing' }
      });
      if (setting && setting.value) {
        return JSON.parse(setting.value);
      }
    } catch (e) {
      console.error('Error fetching raw meat pricing from DB:', e);
    }
    // Default prices as requested by user
    return {
      kurtPrice: 2500,     // ለጥሬ (Raw Cut)
      kitfoPrice: 2200,    // ለክትፎ (Kitfo Cut)
      tibsWotPrice: 1800,  // ለጥብስ እና ወጥ (Tibs & Wot Cut)
      available: true,
      updatedAt: new Date().toISOString()
    };
  }

  public static async updateRawMeatPricing(pricing: {
    kurtPrice: number;
    kitfoPrice: number;
    tibsWotPrice: number;
    available?: boolean;
  }) {
    const dataToSave = {
      kurtPrice: Number(pricing.kurtPrice) || 2500,
      kitfoPrice: Number(pricing.kitfoPrice) || 2200,
      tibsWotPrice: Number(pricing.tibsWotPrice) || 1800,
      available: pricing.available !== undefined ? Boolean(pricing.available) : true,
      updatedAt: new Date().toISOString()
    };

    await prisma.setting.upsert({
      where: { key: 'raw_meat_pricing' },
      update: { value: JSON.stringify(dataToSave) },
      create: { key: 'raw_meat_pricing', value: JSON.stringify(dataToSave) }
    });

    return dataToSave;
  }

  // ==================== SLAUGHTER & OPTIONAL SERVICES PRICING ====================
  public static async getSlaughterPricing() {
    try {
      const setting = await prisma.setting.findUnique({
        where: { key: 'slaughter_pricing' }
      });
      if (setting && setting.value) {
        return JSON.parse(setting.value);
      }
    } catch (e) {
      console.error('Error fetching slaughter pricing from DB:', e);
    }
    // Default prices as requested by user
    return {
      slaughterFee: 600,   // Base slaughtering fee (default: 600 ETB)
      travelFee: 200,      // Extra fee when slaughter worker travels with delivery or customer takes him along (+200 ETB)
      updatedAt: new Date().toISOString()
    };
  }

  public static async updateSlaughterPricing(pricing: {
    slaughterFee: number;
    travelFee?: number;
  }) {
    const dataToSave = {
      slaughterFee: Number(pricing.slaughterFee) || 600,
      travelFee: pricing.travelFee !== undefined ? Number(pricing.travelFee) : 200,
      updatedAt: new Date().toISOString()
    };

    await prisma.setting.upsert({
      where: { key: 'slaughter_pricing' },
      update: { value: JSON.stringify(dataToSave) },
      create: { key: 'slaughter_pricing', value: JSON.stringify(dataToSave) }
    });

    return dataToSave;
  }

  // ==================== CONTACT US MESSAGES ====================
  public static async createContactMessage(data: {
    name: string;
    phone: string;
    email?: string;
    animalId?: string;
    serviceNeeded?: string;
    message: string;
  }): Promise<ContactMessage> {
    const db = prisma as any;
    const created = await db.contactMessage.create({
      data: {
        id: `MSG-${Date.now().toString().slice(-6)}`,
        name: data.name.trim(),
        phone: data.phone.trim(),
        email: data.email ? data.email.trim() : null,
        animalId: data.animalId ? data.animalId.trim() : null,
        serviceNeeded: data.serviceNeeded ? data.serviceNeeded.trim() : null,
        message: data.message.trim(),
        read: false,
        createdAt: new Date()
      }
    });

    // Automatically alert the admin with an unread notification!
    const summary = data.message.length > 70 ? data.message.slice(0, 70) + '...' : data.message;
    await prisma.adminNotification.create({
      data: {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        type: 'CONTACT_MESSAGE',
        title: '💬 New Contact Message Received',
        message: `Inquiry from ${data.name} (📞 ${data.phone}): "${summary}"`,
        read: false,
        createdAt: new Date()
      }
    });

    return {
      id: created.id,
      name: created.name,
      phone: created.phone,
      email: created.email || undefined,
      animalId: created.animalId || undefined,
      serviceNeeded: created.serviceNeeded || undefined,
      message: created.message,
      read: created.read,
      createdAt: created.createdAt.toISOString()
    };
  }

  public static async getContactMessages(): Promise<ContactMessage[]> {
    try {
      const db = prisma as any;
      const msgs = await db.contactMessage.findMany({
        orderBy: { createdAt: 'desc' }
      });
      return msgs.map((m: any) => ({
        id: m.id,
        name: m.name,
        phone: m.phone,
        email: m.email || undefined,
        animalId: m.animalId || undefined,
        serviceNeeded: m.serviceNeeded || undefined,
        message: m.message,
        read: Boolean(m.read),
        createdAt: m.createdAt.toISOString()
      }));
    } catch (e) {
      console.error('Error fetching contact messages:', e);
      return [];
    }
  }

  public static async markContactMessageRead(id: string): Promise<boolean> {
    try {
      const db = prisma as any;
      await db.contactMessage.update({
        where: { id },
        data: { read: true }
      });
      return true;
    } catch {
      return false;
    }
  }

  public static async deleteContactMessage(id: string): Promise<boolean> {
    try {
      const db = prisma as any;
      await db.contactMessage.delete({
        where: { id }
      });
      return true;
    } catch {
      return false;
    }
  }
}
