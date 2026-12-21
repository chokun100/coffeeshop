import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '..';
import { user } from '../schema/auth';
import {
  categories,
  defaultCategories,
  defaultMenuItems,
  menuItems,
  orders,
  orderItems,
  shopSettings,
  tables,
} from '../schema/shop';

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type OrderType = 'dine_in' | 'takeaway';
export type ItemSize = 'S' | 'M' | 'L';
export type MilkType = 'none' | 'whole' | 'skim' | 'oat' | 'soy' | 'almond';
export type SugarLevel = 'none' | 'less' | 'normal' | 'extra';
export type UserRole = 'admin' | 'staff' | 'customer';

// Helper type for menu items with category
export type MenuCategory = {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
  position: number;
  isActive: boolean;
  items: Array<{
    id: number;
    name: string;
    description: string | null;
    priceCents: number;
    imageUrl: string | null;
    position: number;
    isActive: boolean;
    categoryId: number;
  }>;
};

// Store settings
export async function getShopSettings() {
  const rows = await db.select().from(shopSettings).orderBy(asc(shopSettings.id)).limit(1);
  if (rows[0]) return rows[0];

  const [created] = await db
    .insert(shopSettings)
    .values({})
    .returning();
  if (!created) {
    throw new Error('Failed to initialize shop settings');
  }
  return created;
}

export async function upsertShopSettings(input: {
  storeName?: string;
  address?: string | null;
  email?: string | null;
  phone?: string | null;
  currency?: string;
  logoUrl?: string | null;
  enablePrint?: boolean;
  showStoreDetails?: boolean;
  showCustomerDetails?: boolean;
  printFormat?: string;
  printHeader?: string | null;
  printFooter?: string | null;
  showNotes?: boolean;
  printToken?: boolean;
  taxRatePercent?: number;
  taxInclusive?: boolean;
  enableQrMenu?: boolean;
  paymentMethods?: string;
}) {
  const current = await getShopSettings();
  const [updated] = await db
    .update(shopSettings)
    .set({
      storeName: input.storeName !== undefined ? input.storeName : current.storeName,
      address: input.address !== undefined ? input.address : current.address,
      email: input.email !== undefined ? input.email : current.email,
      phone: input.phone !== undefined ? input.phone : current.phone,
      currency: input.currency !== undefined ? input.currency : current.currency,
      logoUrl: input.logoUrl !== undefined ? input.logoUrl : current.logoUrl,
      enablePrint: input.enablePrint !== undefined ? input.enablePrint : current.enablePrint,
      showStoreDetails:
        input.showStoreDetails !== undefined ? input.showStoreDetails : current.showStoreDetails,
      showCustomerDetails:
        input.showCustomerDetails !== undefined
          ? input.showCustomerDetails
          : current.showCustomerDetails,
      printFormat: input.printFormat !== undefined ? input.printFormat : current.printFormat,
      printHeader: input.printHeader !== undefined ? input.printHeader : current.printHeader,
      printFooter: input.printFooter !== undefined ? input.printFooter : current.printFooter,
      showNotes: input.showNotes !== undefined ? input.showNotes : current.showNotes,
      printToken: input.printToken !== undefined ? input.printToken : current.printToken,
      taxRatePercent:
        input.taxRatePercent !== undefined ? input.taxRatePercent : current.taxRatePercent,
      taxInclusive: input.taxInclusive !== undefined ? input.taxInclusive : current.taxInclusive,
      enableQrMenu: input.enableQrMenu !== undefined ? input.enableQrMenu : current.enableQrMenu,
      paymentMethods:
        input.paymentMethods !== undefined ? input.paymentMethods : current.paymentMethods,
      updatedAt: sql`now()`,
    })
    .where(eq(shopSettings.id, current.id))
    .returning();

  return updated ?? current;
}

export async function getMenu(includeInactive = false): Promise<MenuCategory[]> {
  const allCategories = includeInactive
    ? await db.select().from(categories).orderBy(asc(categories.position), asc(categories.id))
    : await db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.position), asc(categories.id));

  const allMenuItems = includeInactive
    ? await db.select().from(menuItems).orderBy(asc(menuItems.position), asc(menuItems.id))
    : await db
        .select()
        .from(menuItems)
        .where(eq(menuItems.isActive, true))
        .orderBy(asc(menuItems.position), asc(menuItems.id));

  return allCategories.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description,
    imageUrl: category.imageUrl,
    position: category.position,
    isActive: category.isActive,
    items: allMenuItems
      .filter((item) => item.categoryId === category.id)
      .map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        priceCents: item.priceCents,
        imageUrl: item.imageUrl,
        position: item.position,
        isActive: item.isActive,
        categoryId: item.categoryId,
      })),
  }));
}

export async function createOrder(
  customerName: string,
  orderType: OrderType,
  items: Array<{
    menuItemId: number;
    quantity: number;
    size: ItemSize;
    milkType: MilkType;
    sugarLevel: SugarLevel;
    notes?: string;
    itemName: string;
    unitPriceCents: number;
  }>,
  notes?: string,
  userId?: string,
  options?: {
    tableName?: string | null;
    isPaid?: boolean;
    paymentMethod?: string | null;
  },
) {
  const totalCents = items.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0,
  );
  const isPaid = Boolean(options?.isPaid);
  const paymentMethod = options?.paymentMethod?.trim() || null;
  const tableName = options?.tableName?.trim() || null;
  const paidAt = isPaid ? new Date() : null;

  return await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({
        customerName,
        tableName,
        orderType,
        status: 'pending',
        totalCents,
        isPaid,
        paymentMethod,
        paidAt,
        notes: notes?.trim() || null,
        userId: userId || null,
      })
      .returning();

    if (!order) {
      throw new Error('Failed to create order');
    }

    const queueNumber = `M${String(order.id).padStart(2, '0')}`;

    const [orderWithQueue] = await tx
      .update(orders)
      .set({ queueNumber })
      .where(eq(orders.id, order.id))
      .returning();

    const orderItemsData = items.map((item) => ({
      orderId: order.id,
      menuItemId: item.menuItemId,
      itemName: item.itemName,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      size: item.size,
      milkType: item.milkType,
      sugarLevel: item.sugarLevel,
      notes: item.notes?.trim() || null,
    }));

    const insertedItems = await tx.insert(orderItems).values(orderItemsData).returning();

    return {
      ...(orderWithQueue ?? { ...order, queueNumber }),
      items: insertedItems,
      itemCount: insertedItems.reduce((sum, it) => sum + it.quantity, 0),
    };
  });
}

export async function getOrderById(id: number) {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, id))
    .limit(1);

  if (!order) return null;

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, id))
    .orderBy(asc(orderItems.id));

  return {
    ...order,
    items,
    itemCount: items.reduce((sum, it) => sum + it.quantity, 0),
  };
}

export async function updateOrderStatus(id: number, status: OrderStatus) {
  const [order] = await db
    .update(orders)
    .set({ status, updatedAt: new Date() })
    .where(eq(orders.id, id))
    .returning();

  return order ?? null;
}

export async function updateOrderPayment(
  id: number,
  isPaid: boolean,
  paymentMethod?: string | null,
) {
  const [existing] = await db
    .select({
      paymentMethod: orders.paymentMethod,
      paidAt: orders.paidAt,
    })
    .from(orders)
    .where(eq(orders.id, id))
    .limit(1);

  if (!existing) return null;

  const [updated] = await db
    .update(orders)
    .set({
      isPaid,
      paymentMethod: isPaid
        ? paymentMethod !== undefined
          ? paymentMethod
          : existing.paymentMethod ?? 'Cash'
        : null,
      paidAt: isPaid ? existing.paidAt ?? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, id))
    .returning();

  return updated ?? null;
}

export async function getOrders(limit = 50, status?: OrderStatus) {
  const safeLimit = Math.max(1, Math.min(1000, Number.isFinite(limit) ? limit : 50));

  const orderRows = status
    ? await db
        .select()
        .from(orders)
        .where(eq(orders.status, status))
        .orderBy(desc(orders.createdAt), desc(orders.id))
        .limit(safeLimit)
    : await db
        .select()
        .from(orders)
        .orderBy(desc(orders.createdAt), desc(orders.id))
        .limit(safeLimit);

  if (orderRows.length === 0) return [];

  const orderIds = orderRows.map((o) => o.id);
  const itemRows = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds))
    .orderBy(asc(orderItems.id));

  const itemsByOrder = new Map<number, typeof itemRows>();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.orderId);
    if (list) {
      list.push(item);
    } else {
      itemsByOrder.set(item.orderId, [item]);
    }
  }

  return orderRows.map((o) => {
    const items = itemsByOrder.get(o.id) ?? [];
    return {
      ...o,
      items,
      itemCount: items.reduce((sum, it) => sum + it.quantity, 0),
    };
  });
}

// Update a menu item's image URL
export async function updateMenuItemImage(id: number, imageUrl: string | null) {
  const [item] = await db
    .update(menuItems)
    .set({ imageUrl, updatedAt: new Date() })
    .where(eq(menuItems.id, id))
    .returning();
  return item ?? null;
}

// Update full menu item details
export async function updateMenuItem(
  id: number,
  input: {
    name?: string;
    description?: string | null;
    priceCents?: number;
    categoryId?: number;
    imageUrl?: string | null;
    isActive?: boolean;
    position?: number;
  },
) {
  const [existing] = await db
    .select()
    .from(menuItems)
    .where(eq(menuItems.id, id))
    .limit(1);

  if (!existing) return null;

  const [updated] = await db
    .update(menuItems)
    .set({
      name: input.name !== undefined ? input.name : existing.name,
      description: input.description !== undefined ? input.description : existing.description,
      priceCents: input.priceCents !== undefined ? input.priceCents : existing.priceCents,
      categoryId: input.categoryId !== undefined ? input.categoryId : existing.categoryId,
      imageUrl: input.imageUrl !== undefined ? input.imageUrl : existing.imageUrl,
      isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
      position: input.position !== undefined ? input.position : existing.position,
      updatedAt: new Date(),
    })
    .where(eq(menuItems.id, id))
    .returning();

  return updated ?? null;
}

// Soft-delete menu item so existing order_items references remain valid
export async function deleteMenuItem(id: number) {
  const [updated] = await db
    .update(menuItems)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(menuItems.id, id))
    .returning();
  return updated ?? null;
}

// Seed the database with initial data
export async function seedDatabase() {
  console.log('🌱 Seeding database with initial data...');

  const existingCategories = await db.select().from(categories).orderBy(asc(categories.id));
  let categoryList = existingCategories;

  if (existingCategories.length === 0) {
    console.log('  → Inserting categories...');
    categoryList = await db
      .insert(categories)
      .values(defaultCategories)
      .onConflictDoNothing()
      .returning();
    console.log(`  ✓ Inserted ${categoryList.length} categories`);
  }

  const existingItems = await db.select({ count: sql<number>`count(*)::int` }).from(menuItems);
  let insertedMenuItems: Array<typeof menuItems.$inferSelect> = [];

  if ((existingItems[0]?.count ?? 0) === 0 && categoryList.length > 0) {
    console.log('  → Inserting menu items...');
    const catIdByPos = new Map<number, number>();
    categoryList.forEach((cat, idx) => {
      catIdByPos.set(idx + 1, cat.id);
    });
    const fallbackCatId = categoryList[0]!.id;
    const mappedItems = defaultMenuItems.map((it) => ({
      ...it,
      categoryId: catIdByPos.get(it.categoryId) ?? fallbackCatId,
    }));
    insertedMenuItems = await db
      .insert(menuItems)
      .values(mappedItems)
      .onConflictDoNothing()
      .returning();
    console.log(`  ✓ Inserted ${insertedMenuItems.length} menu items`);
  }

  // Ensure default tables exist if empty
  const existingTables = await db.select({ count: sql<number>`count(*)::int` }).from(tables);
  if ((existingTables[0]?.count ?? 0) === 0) {
    await db.insert(tables).values([
      { name: 'Table 1', maxSeats: 2 },
      { name: 'Table 2', maxSeats: 2 },
      { name: 'Table 3', maxSeats: 4 },
      { name: 'Table 4', maxSeats: 4 },
    ]);
  }

  // Ensure default shop settings row exists
  await getShopSettings();

  console.log('✅ Database seeding completed!');
  return {
    categories: categoryList,
    menuItems: insertedMenuItems,
  };
}

// Check if database needs seeding
export async function needsSeeding(): Promise<boolean> {
  const result = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(categories);

  return (result[0]?.count ?? 0) === 0;
}

// Tables
export async function getTables() {
  return await db.select().from(tables).orderBy(asc(tables.id));
}

export async function updateTables(
  inputTables: Array<{ id?: number; name: string; maxSeats: number }>,
) {
  return await db.transaction(async (tx) => {
    const existing = await tx.select().from(tables);
    const existingIds = new Set(existing.map((t) => t.id));
    const keptIds = new Set(
      inputTables
        .map((t) => t.id)
        .filter((id): id is number => typeof id === 'number' && existingIds.has(id)),
    );

    const toDelete = existing.filter((t) => !keptIds.has(t.id));
    if (toDelete.length > 0) {
      await tx.delete(tables).where(inArray(tables.id, toDelete.map((t) => t.id)));
    }

    for (const t of inputTables) {
      const cleanName = t.name.trim() || 'Table';
      const cleanSeats = Math.max(1, Math.min(20, Math.round(t.maxSeats || 2)));
      if (typeof t.id === 'number' && existingIds.has(t.id)) {
        await tx
          .update(tables)
          .set({ name: cleanName, maxSeats: cleanSeats, updatedAt: new Date() })
          .where(eq(tables.id, t.id));
      } else {
        await tx.insert(tables).values({ name: cleanName, maxSeats: cleanSeats });
      }
    }

    return await tx.select().from(tables).orderBy(asc(tables.id));
  });
}

// Categories CRUD
export async function addCategory(name: string, description?: string | null) {
  const maxPosResult = await db
    .select({ maxPos: sql<number>`coalesce(max(${categories.position}), 0)::int` })
    .from(categories);
  const nextPosition = (maxPosResult[0]?.maxPos ?? 0) + 1;

  const [created] = await db
    .insert(categories)
    .values({
      name: name.trim(),
      description: description?.trim() || null,
      position: nextPosition,
      isActive: true,
    })
    .returning();
  return created;
}

export async function updateCategory(
  id: number,
  input: { name?: string; description?: string | null; isActive?: boolean; position?: number },
) {
  const [existing] = await db
    .select()
    .from(categories)
    .where(eq(categories.id, id))
    .limit(1);

  if (!existing) return null;

  const [updated] = await db
    .update(categories)
    .set({
      name: input.name !== undefined ? input.name.trim() : existing.name,
      description: input.description !== undefined ? input.description : existing.description,
      isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
      position: input.position !== undefined ? input.position : existing.position,
      updatedAt: new Date(),
    })
    .where(eq(categories.id, id))
    .returning();

  return updated ?? null;
}

export async function deleteCategory(id: number) {
  const activeItems = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(menuItems)
    .where(eq(menuItems.categoryId, id));

  if ((activeItems[0]?.count ?? 0) > 0) {
    // Soft-delete category and deactivate its items to preserve historical orders
    await db
      .update(menuItems)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(menuItems.categoryId, id));
    const [deactivated] = await db
      .update(categories)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(categories.id, id))
      .returning();
    return deactivated ?? null;
  }

  const [deleted] = await db.delete(categories).where(eq(categories.id, id)).returning();
  return deleted ?? null;
}

export async function addMenuItem(input: {
  name: string;
  description?: string | null;
  priceCents: number;
  categoryId: number;
  imageUrl?: string | null;
}) {
  const [created] = await db
    .insert(menuItems)
    .values({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      priceCents: input.priceCents,
      categoryId: input.categoryId,
      imageUrl: input.imageUrl ?? null,
      isActive: true,
    })
    .returning();
  return created;
}

// Users management (never exposes password hashes)
const safeUserSelect = {
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  image: user.image,
  isActive: user.isActive,
  emailVerified: user.emailVerified,
  lastLoginAt: user.lastLoginAt,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
};

export async function getUsers() {
  return await db.select(safeUserSelect).from(user).orderBy(desc(user.createdAt));
}

export async function getUserSafeById(id: string) {
  const [found] = await db.select(safeUserSelect).from(user).where(eq(user.id, id)).limit(1);
  return found ?? null;
}

export async function createUserRecord(input: {
  name: string;
  email: string;
  password?: string | null;
  role: UserRole;
  isActive?: boolean;
}) {
  const [created] = await db
    .insert(user)
    .values({
      id: randomUUID(),
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password ?? null,
      role: input.role,
      emailVerified: false,
      isActive: input.isActive ?? true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning(safeUserSelect);
  return created ?? null;
}

export async function updateUserRecord(
  id: string,
  input: {
    name?: string;
    email?: string;
    role?: UserRole;
    isActive?: boolean;
    password?: string;
  },
) {
  const [existing] = await db.select().from(user).where(eq(user.id, id)).limit(1);
  if (!existing) return null;

  const [updated] = await db
    .update(user)
    .set({
      name: input.name !== undefined ? input.name.trim() : existing.name,
      email: input.email !== undefined ? input.email.trim().toLowerCase() : existing.email,
      role: input.role !== undefined ? input.role : existing.role,
      isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
      password: input.password !== undefined ? input.password : existing.password,
      updatedAt: new Date(),
    })
    .where(eq(user.id, id))
    .returning(safeUserSelect);

  return updated ?? null;
}

export async function deleteUserRecord(id: string) {
  const [deleted] = await db.delete(user).where(eq(user.id, id)).returning(safeUserSelect);
  return deleted ?? null;
}
