import type { Todo } from "@kaku/shared";
import { TodoItem } from "./TodoItem.js";

type Props = {
  todos: Todo[];
  onToggle: (todo: Todo) => void;
  onOpen: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
};

export function TodoList({ todos, onToggle, onOpen, onDelete }: Props) {
  if (todos.length === 0) {
    return <p className="empty">No todos yet — add your first one above.</p>;
  }
  return (
    <ul className="todo-list" aria-label="Todos">
      {todos.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggle}
          onOpen={onOpen}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}
