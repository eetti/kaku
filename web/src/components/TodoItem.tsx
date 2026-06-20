import type { Todo } from "@kaku/shared";

type Props = {
  todo: Todo;
  onToggle: (todo: Todo) => void;
  onOpen: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
};

export function TodoItem({ todo, onToggle, onOpen, onDelete }: Props) {
  return (
    <li
      className={`todo-item${todo.isCompleted ? " completed" : ""}`}
      data-testid={`todo-${todo.id}`}
    >
      <input
        type="checkbox"
        aria-label={`Mark "${todo.title}" ${todo.isCompleted ? "incomplete" : "complete"}`}
        checked={todo.isCompleted}
        onChange={() => onToggle(todo)}
      />
      <div>
        <div className="title">{todo.title}</div>
        {todo.description ? <div>{todo.description}</div> : null}
        <div className="meta">
          {todo.dueDate ? <>Due {todo.dueDate} · </> : null}
          Created {todo.createdAt.slice(0, 10)}
        </div>
      </div>
      <div className="item-actions">
        <button
          type="button"
          onClick={() => onOpen(todo)}
          aria-label={`Details for "${todo.title}"`}
        >
          Details
        </button>
        <button
          type="button"
          className="danger"
          onClick={() => onDelete(todo)}
          aria-label={`Delete "${todo.title}"`}
        >
          Delete
        </button>
      </div>
    </li>
  );
}
