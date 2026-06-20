import { useState, type FormEvent } from "react";
import { CreateTodoInputSchema, type CreateTodoInput } from "@kaku/shared";

type Props = {
  onSubmit: (input: CreateTodoInput) => Promise<unknown>;
  pending?: boolean;
};

export function TodoForm({ onSubmit, pending }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const candidate = {
      title,
      ...(description.trim() ? { description } : {}),
      ...(dueDate ? { dueDate } : {}),
    };
    const parsed = CreateTodoInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    try {
      await onSubmit(parsed.data);
      setTitle("");
      setDescription("");
      setDueDate("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create todo");
    }
  };

  return (
    <form className="todo-form" onSubmit={handleSubmit} aria-label="Add todo">
      <input
        type="text"
        placeholder="What needs doing?"
        aria-label="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
      />
      <textarea
        placeholder="Notes (optional)"
        aria-label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={2}
      />
      <div className="row">
        <input
          type="date"
          aria-label="Due date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
        <button type="submit" className="primary" disabled={pending}>
          {pending ? "Adding…" : "Add todo"}
        </button>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
