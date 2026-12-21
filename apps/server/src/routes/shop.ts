import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { createApiResponse, createErrorResponse } from '../lib/api-utils';
import { hashPassword } from '../lib/auth';
import * as shopService from '../services/shop-service';

const shop = new Hono<{
  Variables: {
    userId?: string;
  };
}>();

// Accepts either absolute http(s) URLs or relative app/upload paths like /api/uploads/foo.webp
const imageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (val === '') return true;
      if (val.startsWith('/')) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid URL or relative path starting with /' },
  );

// Store settings
const shopSettingsSchema = z.object({
  storeName: z.string().min(1).max(255),
  address: z.string().max(1000).optional().nullable(),
  email: z.union([z.string().email(), z.literal('')]).optional().nullable(),
  phone: z.string().max(255).optional().nullable(),
  currency: z.string().min(1).max(10),
  logoUrl: imageUrlSchema.optional().nullable(),
  enablePrint: z.boolean().optional(),
  showStoreDetails: z.boolean().optional(),
  showCustomerDetails: z.boolean().optional(),
  printFormat: z.enum(['58mm', '80mm']).optional(),
  printHeader: z.string().max(500).optional().nullable(),
  printFooter: z.string().max(500).optional().nullable(),
  showNotes: z.boolean().optional(),
  printToken: z.boolean().optional(),
  taxRatePercent: z.number().int().min(0).max(100).optional(),
  taxInclusive: z.boolean().optional(),
  enableQrMenu: z.boolean().optional(),
  paymentMethods: z.string().min(1).max(1000).optional(),
});

shop.get('/settings', async (c) => {
  try {
    const settings = await shopService.getShopSettings();
    return createApiResponse(c, { settings });
  } catch (error) {
    console.error('Error fetching shop settings:', error);
    return createErrorResponse(c, 'Failed to fetch shop settings', 500);
  }
});

shop.put('/settings', zValidator('json', shopSettingsSchema.partial()), async (c) => {
  try {
    const body = c.req.valid('json');
    const normalized = {
      ...body,
      email: body.email === '' ? null : body.email,
      logoUrl: body.logoUrl === '' ? null : body.logoUrl,
    };
    const updated = await shopService.upsertShopSettings(normalized);
    return createApiResponse(c, { settings: updated });
  } catch (error) {
    console.error('Error updating shop settings:', error);
    return createErrorResponse(c, 'Failed to update shop settings', 500);
  }
});

// Tables
shop.get('/tables', async (c) => {
  try {
    const tables = await shopService.getTables();
    return createApiResponse(c, { tables });
  } catch (error) {
    console.error('Error fetching tables:', error);
    return createErrorResponse(c, 'Failed to fetch tables', 500);
  }
});

const updateTablesSchema = z.object({
  tables: z.array(
    z.object({
      id: z.number().int().optional(),
      name: z.string().min(1).max(100),
      maxSeats: z.number().int().min(1).max(20),
    }),
  ),
});

shop.put('/tables', zValidator('json', updateTablesSchema), async (c) => {
  try {
    const { tables } = c.req.valid('json');
    const updated = await shopService.updateTables(tables);
    return createApiResponse(c, { tables: updated });
  } catch (error) {
    console.error('Error updating tables:', error);
    return createErrorResponse(c, 'Failed to update tables', 500);
  }
});

// Get menu with categories and items
shop.get('/menu', async (c) => {
  try {
    const includeInactive = c.req.query('includeInactive') === 'true';
    const menu = await shopService.getMenu(includeInactive);
    return createApiResponse(c, { categories: menu });
  } catch (error) {
    console.error('Error fetching menu:', error);
    return createErrorResponse(c, 'Failed to fetch menu', 500);
  }
});

// Add menu item
const addMenuItemSchema = z.object({
  name: z.string().min(1),
  description: z.string().max(1000).optional().nullable(),
  priceCents: z.number().int().min(0),
  categoryId: z.number().int().positive(),
  imageUrl: imageUrlSchema.optional().nullable(),
});

shop.post('/menu/items', zValidator('json', addMenuItemSchema), async (c) => {
  try {
    const body = c.req.valid('json');
    const item = await shopService.addMenuItem({
      ...body,
      imageUrl: body.imageUrl === '' ? null : body.imageUrl,
    });
    return createApiResponse(c, { item }, 201);
  } catch (error) {
    console.error('Error adding menu item:', error);
    return createErrorResponse(c, 'Failed to add menu item', 500);
  }
});

// Update full menu item
const updateMenuItemSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().max(1000).optional().nullable(),
  priceCents: z.number().int().min(0).optional(),
  categoryId: z.number().int().positive().optional(),
  imageUrl: imageUrlSchema.optional().nullable(),
  isActive: z.boolean().optional(),
  position: z.number().int().optional(),
});

shop.patch('/menu/items/:id', zValidator('json', updateMenuItemSchema), async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);
    if (isNaN(id)) {
      return createErrorResponse(c, 'Invalid menu item ID', 400);
    }
    const body = c.req.valid('json');
    const updated = await shopService.updateMenuItem(id, {
      ...body,
      imageUrl: body.imageUrl === '' ? null : body.imageUrl,
    });
    if (!updated) {
      return createErrorResponse(c, 'Menu item not found', 404);
    }
    return createApiResponse(c, { item: updated });
  } catch (error) {
    console.error('Error updating menu item:', error);
    return createErrorResponse(c, 'Failed to update menu item', 500);
  }
});

// Soft-delete menu item
shop.delete('/menu/items/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);
    if (isNaN(id)) {
      return createErrorResponse(c, 'Invalid menu item ID', 400);
    }
    const deleted = await shopService.deleteMenuItem(id);
    if (!deleted) {
      return createErrorResponse(c, 'Menu item not found', 404);
    }
    return createApiResponse(c, { item: deleted });
  } catch (error) {
    console.error('Error deleting menu item:', error);
    return createErrorResponse(c, 'Failed to delete menu item', 500);
  }
});

// Add category
const addCategorySchema = z.object({
  name: z.string().min(1),
  description: z.string().max(500).optional().nullable(),
});

shop.post('/menu/categories', zValidator('json', addCategorySchema), async (c) => {
  try {
    const { name, description } = c.req.valid('json');
    const category = await shopService.addCategory(name, description);
    return createApiResponse(c, { category }, 201);
  } catch (error) {
    console.error('Error adding category:', error);
    return createErrorResponse(c, 'Failed to add category', 500);
  }
});

// Update category
const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
  position: z.number().int().optional(),
});

shop.patch('/menu/categories/:id', zValidator('json', updateCategorySchema), async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);
    if (isNaN(id)) {
      return createErrorResponse(c, 'Invalid category ID', 400);
    }
    const body = c.req.valid('json');
    const updated = await shopService.updateCategory(id, body);
    if (!updated) {
      return createErrorResponse(c, 'Category not found', 404);
    }
    return createApiResponse(c, { category: updated });
  } catch (error) {
    console.error('Error updating category:', error);
    return createErrorResponse(c, 'Failed to update category', 500);
  }
});

// Delete category
shop.delete('/menu/categories/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);
    if (isNaN(id)) {
      return createErrorResponse(c, 'Invalid category ID', 400);
    }
    const deleted = await shopService.deleteCategory(id);
    if (!deleted) {
      return createErrorResponse(c, 'Category not found', 404);
    }
    return createApiResponse(c, { category: deleted });
  } catch (error) {
    console.error('Error deleting category:', error);
    return createErrorResponse(c, 'Failed to delete category', 500);
  }
});

// Update a menu item's image URL
const updateItemImageSchema = z.object({
  imageUrl: imageUrlSchema.nullable().optional(),
});

shop.patch('/menu/items/:id/image', zValidator('json', updateItemImageSchema), async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);
    if (isNaN(id)) {
      return createErrorResponse(c, 'Invalid menu item ID', 400);
    }
    const body = c.req.valid('json');
    const imageUrl = body.imageUrl && body.imageUrl !== '' ? body.imageUrl : null;
    const updated = await shopService.updateMenuItemImage(id, imageUrl);
    if (!updated) {
      return createErrorResponse(c, 'Menu item not found', 404);
    }
    return createApiResponse(c, { item: updated });
  } catch (error) {
    console.error('Error updating menu item image:', error);
    return createErrorResponse(c, 'Failed to update menu item image', 500);
  }
});

// Create order
const createOrderSchema = z.object({
  customerName: z.string().min(1, 'Name is required'),
  tableName: z.string().max(100).optional().nullable(),
  orderType: z.enum(['dine_in', 'takeaway']),
  isPaid: z.boolean().optional(),
  paymentMethod: z.string().max(100).optional().nullable(),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        itemName: z.string().min(1, 'Item name is required'),
        quantity: z.number().int().positive(),
        unitPriceCents: z.number().int().nonnegative(),
        size: z.enum(['S', 'M', 'L']).default('M'),
        milkType: z.enum(['none', 'whole', 'skim', 'oat', 'soy', 'almond']).default('none'),
        sugarLevel: z.enum(['none', 'less', 'normal', 'extra']).default('normal'),
        notes: z.string().optional(),
      }),
    )
    .min(1, 'At least one item is required'),
  notes: z.string().optional(),
});

shop.post('/orders', zValidator('json', createOrderSchema), async (c) => {
  try {
    const data = c.req.valid('json');
    const userId = c.get('userId');

    const order = await shopService.createOrder(
      data.customerName,
      data.orderType,
      data.items,
      data.notes,
      userId,
      {
        tableName: data.tableName,
        isPaid: data.isPaid,
        paymentMethod: data.paymentMethod,
      },
    );

    return createApiResponse(c, { order }, 201);
  } catch (error) {
    console.error('Error creating order:', error);
    return createErrorResponse(c, 'Failed to create order', 500);
  }
});

// Get order by ID
shop.get('/orders/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);
    if (isNaN(id)) {
      return createErrorResponse(c, 'Invalid order ID', 400);
    }

    const order = await shopService.getOrderById(id);
    if (!order) {
      return createErrorResponse(c, 'Order not found', 404);
    }

    return createApiResponse(c, { order });
  } catch (error) {
    console.error('Error fetching order:', error);
    return createErrorResponse(c, 'Failed to fetch order', 500);
  }
});

// Update order status (for staff)
const updateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'preparing', 'ready', 'completed', 'cancelled']),
});

shop.patch('/orders/:id/status', zValidator('json', updateOrderStatusSchema), async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);
    if (isNaN(id)) {
      return createErrorResponse(c, 'Invalid order ID', 400);
    }

    const { status } = c.req.valid('json');
    const updatedOrder = await shopService.updateOrderStatus(id, status);

    if (!updatedOrder) {
      return createErrorResponse(c, 'Order not found', 404);
    }

    return createApiResponse(c, { order: updatedOrder });
  } catch (error) {
    console.error('Error updating order status:', error);
    return createErrorResponse(c, 'Failed to update order status', 500);
  }
});

// Update order payment status
const updateOrderPaymentSchema = z.object({
  isPaid: z.boolean(),
  paymentMethod: z.string().max(100).optional().nullable(),
});

shop.patch('/orders/:id/payment', zValidator('json', updateOrderPaymentSchema), async (c) => {
  try {
    const id = parseInt(c.req.param('id'), 10);
    if (isNaN(id)) {
      return createErrorResponse(c, 'Invalid order ID', 400);
    }

    const { isPaid, paymentMethod } = c.req.valid('json');
    const updatedOrder = await shopService.updateOrderPayment(id, isPaid, paymentMethod);

    if (!updatedOrder) {
      return createErrorResponse(c, 'Order not found', 404);
    }

    return createApiResponse(c, { order: updatedOrder });
  } catch (error) {
    console.error('Error updating order payment:', error);
    return createErrorResponse(c, 'Failed to update order payment', 500);
  }
});

// Get recent orders (includes items and payment info)
const orderStatusValues = new Set(['pending', 'preparing', 'ready', 'completed', 'cancelled']);

shop.get('/orders', async (c) => {
  try {
    const statusParam = c.req.query('status');
    const limitParam = parseInt(c.req.query('limit') || '50', 10);
    const validStatus =
      statusParam && orderStatusValues.has(statusParam)
        ? (statusParam as 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled')
        : undefined;

    const orders = await shopService.getOrders(
      Number.isFinite(limitParam) ? limitParam : 50,
      validStatus,
    );
    return createApiResponse(c, { orders });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return createErrorResponse(c, 'Failed to fetch orders', 500);
  }
});

// Users management (for back-office /users page)
shop.get('/users', async (c) => {
  try {
    const users = await shopService.getUsers();
    return createApiResponse(c, { users });
  } catch (error) {
    console.error('Error fetching users:', error);
    return createErrorResponse(c, 'Failed to fetch users', 500);
  }
});

const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(200).optional(),
  role: z.enum(['admin', 'staff', 'customer']).default('staff'),
  isActive: z.boolean().optional().default(true),
});

shop.post('/users', zValidator('json', createUserSchema), async (c) => {
  try {
    const body = c.req.valid('json');
    const existing = (await shopService.getUsers()).find(
      (u) => u.email.toLowerCase() === body.email.trim().toLowerCase(),
    );
    if (existing) {
      return createErrorResponse(c, 'Email already exists', 409);
    }
    const hashedPassword = body.password ? await hashPassword(body.password) : null;
    const created = await shopService.createUserRecord({
      name: body.name,
      email: body.email,
      password: hashedPassword,
      role: body.role,
      isActive: body.isActive,
    });
    return createApiResponse(c, { user: created }, 201);
  } catch (error) {
    console.error('Error creating user:', error);
    return createErrorResponse(c, 'Failed to create user', 500);
  }
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).max(200).optional(),
  role: z.enum(['admin', 'staff', 'customer']).optional(),
  isActive: z.boolean().optional(),
});

shop.patch('/users/:id', zValidator('json', updateUserSchema), async (c) => {
  try {
    const id = c.req.param('id');
    const body = c.req.valid('json');
    const hashedPassword = body.password ? await hashPassword(body.password) : undefined;
    const updated = await shopService.updateUserRecord(id, {
      name: body.name,
      email: body.email,
      role: body.role,
      isActive: body.isActive,
      password: hashedPassword,
    });
    if (!updated) {
      return createErrorResponse(c, 'User not found', 404);
    }
    return createApiResponse(c, { user: updated });
  } catch (error) {
    console.error('Error updating user:', error);
    return createErrorResponse(c, 'Failed to update user', 500);
  }
});

shop.delete('/users/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const deleted = await shopService.deleteUserRecord(id);
    if (!deleted) {
      return createErrorResponse(c, 'User not found', 404);
    }
    return createApiResponse(c, { user: deleted });
  } catch (error) {
    console.error('Error deleting user:', error);
    return createErrorResponse(c, 'Failed to delete user', 500);
  }
});

// Seed database (allowed in non-production environments)
shop.post('/seed', async (c) => {
  if (process.env.NODE_ENV === 'production') {
    return createErrorResponse(c, 'Not found', 404);
  }

  try {
    const result = await shopService.seedDatabase();
    return createApiResponse(c, { message: 'Database seeded successfully', ...result });
  } catch (error) {
    console.error('Error seeding database:', error);
    return createErrorResponse(c, 'Failed to seed database', 500);
  }
});

export { shop as shopRouter };
