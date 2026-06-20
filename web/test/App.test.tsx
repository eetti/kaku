import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { App } from "../src/App.js";
import { resetTodoStore, server } from "./mocks/todoServer.js";

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
}

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => {
  resetTodoStore();
});

async function createTodo(
  user: ReturnType<typeof userEvent.setup>,
  title: string,
): Promise<void> {
  await user.type(screen.getByLabelText(/^title$/i), title);
  await user.click(screen.getByRole("button", { name: /add todo/i }));
  const list = await screen.findByRole("list", { name: /todos/i });
  await within(list).findByText(title);
}

describe("App", () => {
  it("guides the user through the create → complete → delete flow", async () => {
    const user = userEvent.setup();
    renderApp();

    expect(
      await screen.findByText(/no todos yet/i),
    ).toBeInTheDocument();

    await createTodo(user, "Buy groceries");
    const list = await screen.findByRole("list", { name: /todos/i });

    const checkbox = within(list).getByRole("checkbox");
    await user.click(checkbox);

    await waitFor(() => expect(checkbox).toBeChecked());

    await user.click(
      within(list).getByRole("button", { name: /delete "Buy groceries"/i }),
    );

    expect(
      await screen.findByText(/no todos yet/i),
    ).toBeInTheDocument();
  });

  it("opens the details modal, edits, and reflects the new title", async () => {
    const user = userEvent.setup();
    renderApp();

    await createTodo(user, "Original title");

    const list = await screen.findByRole("list", { name: /todos/i });
    await user.click(
      within(list).getByRole("button", { name: /details for "Original title"/i }),
    );

    const dialog = await screen.findByRole("dialog");
    const titleInput = within(dialog).getByLabelText(/title/i);
    await waitFor(() => expect(titleInput).toHaveValue("Original title"));

    await user.clear(titleInput);
    await user.type(titleInput, "Edited title");
    await user.click(within(dialog).getByRole("button", { name: /^save$/i }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(within(list).getByText("Edited title")).toBeInTheDocument();
  });

  it("closes the details modal on Escape without saving", async () => {
    const user = userEvent.setup();
    renderApp();

    await createTodo(user, "Keep me");

    const list = await screen.findByRole("list", { name: /todos/i });
    await user.click(
      within(list).getByRole("button", { name: /details for "Keep me"/i }),
    );
    const dialog = await screen.findByRole("dialog");

    const titleInput = within(dialog).getByLabelText(/title/i);
    await user.clear(titleInput);
    await user.type(titleInput, "Different");
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(within(list).getByText("Keep me")).toBeInTheDocument();
  });
});
