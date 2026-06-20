import { z } from "zod";

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "dueDate must be YYYY-MM-DD")
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), {
    message: "dueDate is not a real calendar date",
  });

export const TodoSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).optional(),
  dueDate: isoDateString.optional(),
  isCompleted: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const CreateTodoInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  dueDate: isoDateString.optional(),
});

export const UpdateTodoInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    dueDate: isoDateString.optional(),
  })
  .refine(
    (v) =>
      v.title !== undefined ||
      v.description !== undefined ||
      v.dueDate !== undefined,
    { message: "At least one field must be provided" },
  );

export const TodoFilterSchema = z.enum(["completed", "incomplete", "overdue"]);
export const TodoSortFieldSchema = z.enum(["dueDate", "createdAt", "title"]);
export const SortOrderSchema = z.enum(["asc", "desc"]);

export const ListTodosQuerySchema = z.object({
  filter: TodoFilterSchema.optional(),
  sort: TodoSortFieldSchema.optional(),
  order: SortOrderSchema.optional(),
});

export const TodoIdParamSchema = z.object({
  id: z.string().uuid(),
});

export type Todo = z.infer<typeof TodoSchema>;
export type CreateTodoInput = z.infer<typeof CreateTodoInputSchema>;
export type UpdateTodoInput = z.infer<typeof UpdateTodoInputSchema>;
export type TodoFilter = z.infer<typeof TodoFilterSchema>;
export type TodoSortField = z.infer<typeof TodoSortFieldSchema>;
export type SortOrder = z.infer<typeof SortOrderSchema>;
export type ListTodosQuery = z.infer<typeof ListTodosQuerySchema>;
