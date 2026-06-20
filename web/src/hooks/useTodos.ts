import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  CreateTodoInput,
  ListTodosQuery,
  Todo,
  UpdateTodoInput,
} from "@kaku/shared";
import { api } from "../api/client.js";

const todosKey = (query: ListTodosQuery) => ["todos", query] as const;
const todoKey = (id: string) => ["todo", id] as const;

export function useTodos(query: ListTodosQuery) {
  return useQuery<Todo[]>({
    queryKey: todosKey(query),
    queryFn: () => api.list(query),
  });
}

export function useTodo(id: string | null) {
  return useQuery<Todo>({
    queryKey: todoKey(id ?? ""),
    queryFn: () => api.get(id as string),
    enabled: id !== null,
  });
}

export function useTodoMutations() {
  const qc = useQueryClient();
  const invalidateList = () => qc.invalidateQueries({ queryKey: ["todos"] });
  const invalidateOne = (id: string) =>
    qc.invalidateQueries({ queryKey: todoKey(id) });

  const create = useMutation({
    mutationFn: (input: CreateTodoInput) => api.create(input),
    onSuccess: () => invalidateList(),
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTodoInput }) =>
      api.update(id, input),
    onSuccess: (_data, variables) => {
      invalidateList();
      invalidateOne(variables.id);
    },
  });

  const toggle = useMutation({
    mutationFn: ({ id, isCompleted }: { id: string; isCompleted: boolean }) =>
      api.setCompleted(id, isCompleted),
    onSuccess: (_data, variables) => {
      invalidateList();
      invalidateOne(variables.id);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(id),
    onSuccess: () => invalidateList(),
  });

  return { create, update, toggle, remove };
}
