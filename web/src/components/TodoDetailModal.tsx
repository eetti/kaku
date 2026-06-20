import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  UpdateTodoInputSchema,
  type Todo,
  type UpdateTodoInput,
} from "@kaku/shared";
import { useTodo } from "../hooks/useTodos.js";

type Props = {
  todoId: string;
  onClose: () => void;
  onSave: (id: string, input: UpdateTodoInput) => Promise<unknown>;
  savePending?: boolean;
};

export function TodoDetailModal({ todoId, onClose, onSave, savePending }: Props) {
  const { data, isLoading, isError, error } = useTodo(todoId);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (data) titleInputRef.current?.focus();
  }, [data]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        ref={dialogRef}
      >
        <header className="modal-header">
          <h2 id="modal-title">Todo details</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="modal-close"
          >
            ×
          </button>
        </header>

        {isLoading ? <p>Loading…</p> : null}
        {isError ? (
          <p className="error">
            Failed to load todo:{" "}
            {error instanceof Error ? error.message : "Unknown error"}
          </p>
        ) : null}
        {data ? (
          <EditPanel
            todo={data}
            titleInputRef={titleInputRef}
            onSave={onSave}
            onCancel={onClose}
            savePending={savePending}
          />
        ) : null}
      </div>
    </div>
  );
}

type EditPanelProps = {
  todo: Todo;
  titleInputRef: React.RefObject<HTMLInputElement>;
  onSave: (id: string, input: UpdateTodoInput) => Promise<unknown>;
  onCancel: () => void;
  savePending?: boolean;
};

function EditPanel({
  todo,
  titleInputRef,
  onSave,
  onCancel,
  savePending,
}: EditPanelProps) {
  const [title, setTitle] = useState(todo.title);
  const [description, setDescription] = useState(todo.description ?? "");
  const [dueDate, setDueDate] = useState(todo.dueDate ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const candidate: UpdateTodoInput = {
      title,
      description,
      dueDate: dueDate || undefined,
    };
    const parsed = UpdateTodoInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    try {
      await onSave(todo.id, parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    }
  };

  return (
    <>
      <dl className="meta-grid">
        <dt>ID</dt>
        <dd>
          <code>{todo.id}</code>
        </dd>
        <dt>Status</dt>
        <dd>{todo.isCompleted ? "Completed" : "Open"}</dd>
        <dt>Created</dt>
        <dd>{todo.createdAt}</dd>
        <dt>Updated</dt>
        <dd>{todo.updatedAt}</dd>
      </dl>

      <form onSubmit={handleSubmit} className="todo-form" aria-label="Edit todo">
        <label>
          Title
          <input
            ref={titleInputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>
        <label>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </label>
        <label>
          Due date
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </label>

        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="modal-actions">
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={savePending}>
            {savePending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </>
  );
}
