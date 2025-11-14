import { drizzle } from "drizzle-orm/mysql2";
import { customers, tasks, activities, healthHistory } from "./drizzle/schema.ts";

const db = drizzle(process.env.DATABASE_URL);

async function seed() {
  console.log("Seeding database...");

  // Create sample customers
  const customerIds = [];
  
  const sampleCustomers = [
    {
      companyName: "Acme Corporation",
      contactName: "John Smith",
      contactEmail: "john@acme.com",
      contactPhone: "+1-555-0100",
      industry: "Technology",
      website: "https://acme.com",
      healthScore: 85,
      healthStatus: "healthy",
      mrr: 500000,
      notes: "Key enterprise customer, very satisfied with our service",
      createdBy: 1,
    },
    {
      companyName: "TechStart Inc",
      contactName: "Sarah Johnson",
      contactEmail: "sarah@techstart.io",
      contactPhone: "+1-555-0200",
      industry: "SaaS",
      website: "https://techstart.io",
      healthScore: 65,
      healthStatus: "at-risk",
      mrr: 250000,
      notes: "Recent support tickets indicate some concerns about feature gaps",
      createdBy: 1,
    },
    {
      companyName: "Global Solutions Ltd",
      contactName: "Michael Chen",
      contactEmail: "m.chen@globalsolutions.com",
      contactPhone: "+1-555-0300",
      industry: "Consulting",
      website: "https://globalsolutions.com",
      healthScore: 35,
      healthStatus: "critical",
      mrr: 150000,
      notes: "Contract renewal coming up, need immediate attention",
      createdBy: 1,
    },
    {
      companyName: "Innovation Labs",
      contactName: "Emily Davis",
      contactEmail: "emily@innovationlabs.co",
      contactPhone: "+1-555-0400",
      industry: "Research",
      website: "https://innovationlabs.co",
      healthScore: 92,
      healthStatus: "healthy",
      mrr: 350000,
      notes: "Excellent relationship, potential for upsell",
      createdBy: 1,
    },
  ];

  for (const customer of sampleCustomers) {
    const result = await db.insert(customers).values(customer);
    customerIds.push(result[0].insertId);
    console.log(`Created customer: ${customer.companyName}`);
  }

  // Create sample tasks
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(now);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  const sampleTasks = [
    {
      customerId: customerIds[0],
      title: "Quarterly Business Review",
      description: "Schedule and conduct QBR with Acme team",
      status: "pending",
      priority: "high",
      dueDate: nextWeek,
      createdBy: 1,
    },
    {
      customerId: customerIds[1],
      title: "Follow up on support tickets",
      description: "Address concerns raised in recent tickets",
      status: "in-progress",
      priority: "urgent",
      dueDate: tomorrow,
      createdBy: 1,
    },
    {
      customerId: customerIds[2],
      title: "Contract renewal discussion",
      description: "Schedule meeting to discuss contract renewal terms",
      status: "pending",
      priority: "urgent",
      dueDate: yesterday,
      createdBy: 1,
    },
    {
      customerId: customerIds[3],
      title: "Upsell opportunity exploration",
      description: "Present enterprise features to Innovation Labs",
      status: "pending",
      priority: "medium",
      dueDate: nextWeek,
      createdBy: 1,
    },
  ];

  for (const task of sampleTasks) {
    await db.insert(tasks).values(task);
    console.log(`Created task: ${task.title}`);
  }

  // Create sample activities
  const sampleActivities = [
    {
      customerId: customerIds[0],
      type: "call",
      title: "Weekly check-in call",
      content: "Discussed product roadmap and upcoming features. Customer is very satisfied.",
      createdBy: 1,
    },
    {
      customerId: customerIds[1],
      type: "email",
      title: "Feature request follow-up",
      content: "Sent email regarding timeline for requested features",
      createdBy: 1,
    },
    {
      customerId: customerIds[2],
      type: "meeting",
      title: "Emergency meeting",
      content: "Met with customer to address concerns about service quality",
      createdBy: 1,
    },
    {
      customerId: customerIds[3],
      type: "note",
      title: "Expansion opportunity",
      content: "Customer mentioned they're expanding to 3 new regions and may need additional licenses",
      createdBy: 1,
    },
  ];

  for (const activity of sampleActivities) {
    await db.insert(activities).values(activity);
    console.log(`Created activity: ${activity.title}`);
  }

  // Create health history
  const twoWeeksAgo = new Date(now);
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

  const healthRecords = [
    {
      customerId: customerIds[1],
      healthScore: 75,
      healthStatus: "healthy",
      notes: "Initial health score",
      recordedBy: 1,
      createdAt: twoWeeksAgo,
    },
    {
      customerId: customerIds[2],
      healthScore: 60,
      healthStatus: "at-risk",
      notes: "Score dropped due to support issues",
      recordedBy: 1,
      createdAt: twoWeeksAgo,
    },
  ];

  for (const record of healthRecords) {
    await db.insert(healthHistory).values(record);
    console.log(`Created health history record for customer ${record.customerId}`);
  }

  console.log("Seeding completed!");
}

seed().catch(console.error).finally(() => process.exit(0));
