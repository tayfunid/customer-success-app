import { eq, desc, and, gte, lte, or, like, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, 
  users, 
  customers, 
  InsertCustomer, 
  tasks, 
  InsertTask, 
  activities, 
  InsertActivity,
  healthHistory,
  InsertHealthHistory
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// Customer queries
export async function getAllCustomers(searchTerm?: string, healthStatus?: string) {
  const db = await getDb();
  if (!db) return [];

  let query = db.select().from(customers);
  
  const conditions = [];
  if (searchTerm) {
    conditions.push(
      or(
        like(customers.companyName, `%${searchTerm}%`),
        like(customers.contactName, `%${searchTerm}%`),
        like(customers.contactEmail, `%${searchTerm}%`)
      )
    );
  }
  
  if (healthStatus && healthStatus !== 'all') {
    conditions.push(eq(customers.healthStatus, healthStatus as any));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as any;
  }

  return query.orderBy(desc(customers.updatedAt));
}

export async function getCustomerById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createCustomer(customer: InsertCustomer) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(customers).values(customer);
  return result;
}

export async function updateCustomer(id: number, updates: Partial<InsertCustomer>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(customers).set(updates).where(eq(customers.id, id));
}

export async function deleteCustomer(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(customers).where(eq(customers.id, id));
}

export async function getCustomerStats() {
  const db = await getDb();
  if (!db) return { total: 0, healthy: 0, atRisk: 0, critical: 0 };

  const allCustomers = await db.select().from(customers);
  
  return {
    total: allCustomers.length,
    healthy: allCustomers.filter(c => c.healthStatus === 'healthy').length,
    atRisk: allCustomers.filter(c => c.healthStatus === 'at-risk').length,
    critical: allCustomers.filter(c => c.healthStatus === 'critical').length,
  };
}

// Task queries
export async function getTasksByCustomer(customerId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(tasks).where(eq(tasks.customerId, customerId)).orderBy(desc(tasks.createdAt));
}

export async function getAllTasks(status?: string) {
  const db = await getDb();
  if (!db) return [];

  let query = db.select().from(tasks);
  
  if (status && status !== 'all') {
    query = query.where(eq(tasks.status, status as any)) as any;
  }

  return query.orderBy(desc(tasks.createdAt));
}

export async function getOverdueTasks() {
  const db = await getDb();
  if (!db) return [];

  const now = new Date();
  return db.select()
    .from(tasks)
    .where(
      and(
        lte(tasks.dueDate, now),
        or(
          eq(tasks.status, 'pending'),
          eq(tasks.status, 'in-progress')
        )
      )
    )
    .orderBy(tasks.dueDate);
}

export async function createTask(task: InsertTask) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(tasks).values(task);
  return result;
}

export async function updateTask(id: number, updates: Partial<InsertTask>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  if (updates.status === 'completed' && !updates.completedAt) {
    updates.completedAt = new Date();
  }

  await db.update(tasks).set(updates).where(eq(tasks.id, id));
}

export async function deleteTask(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(tasks).where(eq(tasks.id, id));
}

// Activity queries
export async function getActivitiesByCustomer(customerId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(activities).where(eq(activities.customerId, customerId)).orderBy(desc(activities.createdAt));
}

export async function getRecentActivities(limit: number = 10) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(activities).orderBy(desc(activities.createdAt)).limit(limit);
}

export async function createActivity(activity: InsertActivity) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(activities).values(activity);
  return result;
}

// Health history queries
export async function getHealthHistoryByCustomer(customerId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(healthHistory).where(eq(healthHistory.customerId, customerId)).orderBy(desc(healthHistory.createdAt));
}

export async function createHealthHistory(history: InsertHealthHistory) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(healthHistory).values(history);
  return result;
}
