import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { eq, inArray, sql } from "drizzle-orm";
import { db, ensureShopSchema } from "./index";
import { user } from "./schema/auth";
import { categories, menuItems, shopSettings, tables } from "./schema/shop";
import {
  catalogCategories,
  catalogItems,
  defaultTables,
  demoAdmin,
  retiredItemNames,
  shopProfile,
} from "./catalog";

async function main() {
  await ensureShopSchema();

  const categoryIdByName = new Map<string, number>();
  const existingCategories = await db.select().from(categories);

  for (const category of catalogCategories) {
    const found =
      existingCategories.find((row) => row.name === category.name) ??
      existingCategories.find((row) => row.name === category.renameFrom);

    if (found) {
      await db
        .update(categories)
        .set({
          name: category.name,
          description: category.description,
          imageUrl: category.imageUrl,
          position: category.position,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(categories.id, found.id));
      categoryIdByName.set(category.name, found.id);
    } else {
      const [created] = await db
        .insert(categories)
        .values({
          name: category.name,
          description: category.description,
          imageUrl: category.imageUrl,
          position: category.position,
          isActive: true,
        })
        .returning();
      if (!created) throw new Error(`Failed to create category ${category.name}`);
      categoryIdByName.set(category.name, created.id);
    }
  }

  const existingItems = await db.select().from(menuItems);
  let updated = 0;
  let inserted = 0;

  for (const item of catalogItems) {
    const categoryId = categoryIdByName.get(item.categoryName);
    if (!categoryId) throw new Error(`Missing category ${item.categoryName}`);

    const found = existingItems.find((row) => item.matchNames.includes(row.name));
    if (found) {
      await db
        .update(menuItems)
        .set({
          name: item.name,
          description: item.description,
          priceCents: item.priceCents,
          imageUrl: item.imageUrl,
          categoryId,
          position: item.position,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(menuItems.id, found.id));
      updated += 1;
    } else {
      await db.insert(menuItems).values({
        name: item.name,
        description: item.description,
        priceCents: item.priceCents,
        imageUrl: item.imageUrl,
        categoryId,
        position: item.position,
        isActive: true,
      });
      inserted += 1;
    }
  }

  const retired = await db
    .update(menuItems)
    .set({ isActive: false, updatedAt: new Date() })
    .where(inArray(menuItems.name, retiredItemNames))
    .returning({ id: menuItems.id });

  const tableCount = await db.select({ count: sql<number>`count(*)::int` }).from(tables);
  if ((tableCount[0]?.count ?? 0) === 0) {
    await db.insert(tables).values(defaultTables);
  }

  const [settings] = await db.select().from(shopSettings).limit(1);
  if (!settings) {
    await db.insert(shopSettings).values(shopProfile);
  } else {
    await db.update(shopSettings).set({ ...shopProfile, updatedAt: new Date() }).where(eq(shopSettings.id, settings.id));
  }

  const passwordHash = await bcrypt.hash(demoAdmin.password, 10);
  const [existingAdmin] = await db
    .select()
    .from(user)
    .where(eq(user.email, demoAdmin.email))
    .limit(1);

  if (existingAdmin) {
    await db
      .update(user)
      .set({
        name: demoAdmin.name,
        password: passwordHash,
        role: demoAdmin.role,
        isActive: true,
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(user.id, existingAdmin.id));
  } else {
    await db.insert(user).values({
      id: randomUUID(),
      name: demoAdmin.name,
      email: demoAdmin.email,
      password: passwordHash,
      role: demoAdmin.role,
      isActive: true,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  console.log(
    `Catalog applied: ${updated} items updated, ${inserted} inserted, ${retired.length} retired.`,
  );
  console.log(`Admin: ${demoAdmin.email}`);
}

main()
  .then(async () => {
    await db.$client.end();
  })
  .catch(async (error) => {
    console.error(error);
    await db.$client.end();
    process.exit(1);
  });
