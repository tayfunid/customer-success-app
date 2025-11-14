import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  customers: router({
    list: protectedProcedure
      .input(z.object({
        searchTerm: z.string().optional(),
        healthStatus: z.enum(['all', 'healthy', 'at-risk', 'critical']).optional(),
      }).optional())
      .query(async ({ input }) => {
        return db.getAllCustomers(input?.searchTerm, input?.healthStatus);
      }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return db.getCustomerById(input.id);
      }),

    create: protectedProcedure
      .input(z.object({
        companyName: z.string().min(1),
        contactName: z.string().optional(),
        contactEmail: z.string().email().optional(),
        contactPhone: z.string().optional(),
        industry: z.string().optional(),
        website: z.string().url().optional(),
        healthScore: z.number().min(0).max(100).optional(),
        healthStatus: z.enum(['healthy', 'at-risk', 'critical']).optional(),
        mrr: z.number().optional(),
        contractStartDate: z.date().optional(),
        contractEndDate: z.date().optional(),
        notes: z.string().optional(),
        assignedTo: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const healthScore = input.healthScore ?? 75;
        const healthStatus = input.healthStatus ?? 
          (healthScore >= 80 ? 'healthy' : healthScore >= 50 ? 'at-risk' : 'critical');

        await db.createCustomer({
          ...input,
          healthScore,
          healthStatus,
          mrr: input.mrr ?? 0,
          createdBy: ctx.user.id,
        });

        return { success: true };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        companyName: z.string().min(1).optional(),
        contactName: z.string().optional(),
        contactEmail: z.string().email().optional(),
        contactPhone: z.string().optional(),
        industry: z.string().optional(),
        website: z.string().url().optional(),
        healthScore: z.number().min(0).max(100).optional(),
        healthStatus: z.enum(['healthy', 'at-risk', 'critical']).optional(),
        mrr: z.number().optional(),
        contractStartDate: z.date().optional(),
        contractEndDate: z.date().optional(),
        notes: z.string().optional(),
        assignedTo: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { id, ...updates } = input;
        
        // If health score is updated, auto-update health status
        if (updates.healthScore !== undefined && updates.healthStatus === undefined) {
          const score = updates.healthScore;
          updates.healthStatus = score >= 80 ? 'healthy' : score >= 50 ? 'at-risk' : 'critical';
          
          // Record health history
          await db.createHealthHistory({
            customerId: id,
            healthScore: score,
            healthStatus: updates.healthStatus,
            recordedBy: ctx.user.id,
          });
        }

        await db.updateCustomer(id, updates);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteCustomer(input.id);
        return { success: true };
      }),

    stats: protectedProcedure.query(async () => {
      return db.getCustomerStats();
    }),
  }),

  tasks: router({
    list: protectedProcedure
      .input(z.object({
        status: z.enum(['all', 'pending', 'in-progress', 'completed', 'cancelled']).optional(),
      }).optional())
      .query(async ({ input }) => {
        return db.getAllTasks(input?.status);
      }),

    byCustomer: protectedProcedure
      .input(z.object({ customerId: z.number() }))
      .query(async ({ input }) => {
        return db.getTasksByCustomer(input.customerId);
      }),

    overdue: protectedProcedure.query(async () => {
      return db.getOverdueTasks();
    }),

    create: protectedProcedure
      .input(z.object({
        customerId: z.number(),
        title: z.string().min(1),
        description: z.string().optional(),
        status: z.enum(['pending', 'in-progress', 'completed', 'cancelled']).optional(),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
        dueDate: z.date().optional(),
        assignedTo: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        await db.createTask({
          ...input,
          status: input.status ?? 'pending',
          priority: input.priority ?? 'medium',
          createdBy: ctx.user.id,
        });
        return { success: true };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).optional(),
        description: z.string().optional(),
        status: z.enum(['pending', 'in-progress', 'completed', 'cancelled']).optional(),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
        dueDate: z.date().optional(),
        assignedTo: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...updates } = input;
        await db.updateTask(id, updates);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteTask(input.id);
        return { success: true };
      }),
  }),

  activities: router({
    byCustomer: protectedProcedure
      .input(z.object({ customerId: z.number() }))
      .query(async ({ input }) => {
        return db.getActivitiesByCustomer(input.customerId);
      }),

    recent: protectedProcedure
      .input(z.object({ limit: z.number().optional() }).optional())
      .query(async ({ input }) => {
        return db.getRecentActivities(input?.limit);
      }),

    create: protectedProcedure
      .input(z.object({
        customerId: z.number(),
        type: z.enum(['email', 'call', 'meeting', 'note', 'support-ticket']),
        title: z.string().min(1),
        content: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        await db.createActivity({
          ...input,
          createdBy: ctx.user.id,
        });
        return { success: true };
      }),
  }),

  healthHistory: router({
    byCustomer: protectedProcedure
      .input(z.object({ customerId: z.number() }))
      .query(async ({ input }) => {
        return db.getHealthHistoryByCustomer(input.customerId);
      }),
  }),
});

export type AppRouter = typeof appRouter;
