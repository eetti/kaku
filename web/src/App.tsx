import { useRef, useState } from "react";
import type {
  ListTodosQuery,
  SortOrder,
  Todo,
  TodoFilter,
  TodoSortField,
} from "@kaku/shared";
import { TodoDetailModal } from "./components/TodoDetailModal.js";
import { TodoForm } from "./components/TodoForm.js";
import { TodoList } from "./components/TodoList.js";
import { useTodoMutations, useTodos } from "./hooks/useTodos.js";

export function App() {
  const [filter, setFilter] = useState<TodoFilter | "">("");
  const [sort, setSort] = useState<TodoSortField>("createdAt");
  const [order, setOrder] = useState<SortOrder>("asc");
  const [selectedTodoId, setSelectedTodoId] = useState<string | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const query: ListTodosQuery = {
    ...(filter ? { filter } : {}),
    sort,
    order,
  };

  const todosQuery = useTodos(query);
  const { create, update, toggle, remove } = useTodoMutations();

  const handleToggle = (todo: Todo) =>
    toggle.mutate({ id: todo.id, isCompleted: !todo.isCompleted });
  const handleDelete = (todo: Todo) => remove.mutate(todo.id);
  const handleOpen = (todo: Todo) => {
    lastTriggerRef.current = document.activeElement as HTMLElement | null;
    setSelectedTodoId(todo.id);
  };
  const handleCloseModal = () => {
    setSelectedTodoId(null);
    lastTriggerRef.current?.focus();
  };

  return (
    <main>
      <h1>Kaku — Todos</h1>
      <TodoForm
        onSubmit={(input) => create.mutateAsync(input)}
        pending={create.isPending}
      />
      <div className="controls" role="group" aria-label="List controls">
        <label>
          Filter
          <select
            aria-label="Filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as TodoFilter | "")}
          >
            <option value="">All</option>
            <option value="incomplete">Incomplete</option>
            <option value="completed">Completed</option>
            <option value="overdue">Overdue</option>
          </select>
        </label>
        <label>
          Sort
          <select
            aria-label="Sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as TodoSortField)}
          >
            <option value="createdAt">Created</option>
            <option value="dueDate">Due date</option>
            <option value="title">Title</option>
          </select>
        </label>
        <label>
          Order
          <select
            aria-label="Order"
            value={order}
            onChange={(e) => setOrder(e.target.value as SortOrder)}
          >
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>
      </div>

      {todosQuery.isLoading ? (
        <p>Loading…</p>
      ) : todosQuery.isError ? (
        <p className="error">
          Failed to load todos:{" "}
          {todosQuery.error instanceof Error
            ? todosQuery.error.message
            : "Unknown error"}
        </p>
      ) : (
        <TodoList
          todos={todosQuery.data ?? []}
          onToggle={handleToggle}
          onOpen={handleOpen}
          onDelete={handleDelete}
        />
      )}

      {selectedTodoId ? (
        <TodoDetailModal
          todoId={selectedTodoId}
          onClose={handleCloseModal}
          savePending={update.isPending}
          onSave={async (id, input) => {
            await update.mutateAsync({ id, input });
            handleCloseModal();
          }}
        />
      ) : null}
    </main>
  );
}
