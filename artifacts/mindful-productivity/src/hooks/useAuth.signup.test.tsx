import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "./useAuth";

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  default: {
    auth: {
      signUp: mocks.signUp,
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
    },
  },
}));

function Probe() {
  const { signUp } = useAuth();
  return (
    <button
      type="button"
      onClick={async () => {
        const result = await signUp("ada@example.com", "secret-pass");
        (document.body as HTMLElement & { dataset: DOMStringMap }).dataset.outcome =
          result.outcome ?? (result.error ? "error" : "none");
      }}
    >
      sign up
    </button>
  );
}

describe("useAuth signUp outcomes", () => {
  it("keeps the confirmation redirect and distinguishes empty identities from a pending confirmation", async () => {
    const user = userEvent.setup();
    mocks.signUp.mockResolvedValueOnce({
      data: { user: { identities: [] }, session: null },
      error: null,
    });
    const view = render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await user.click(screen.getByRole("button", { name: "sign up" }));
    expect(document.body.dataset.outcome).toBe("already_registered");
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "secret-pass",
      options: { emailRedirectTo: "https://kindease.app/auth" },
    });

    mocks.signUp.mockResolvedValueOnce({
      data: { user: { identities: [{ id: "identity-1" }] }, session: null },
      error: null,
    });
    view.rerender(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await user.click(screen.getByRole("button", { name: "sign up" }));
    expect(document.body.dataset.outcome).toBe("confirmation_required");

    mocks.signUp.mockResolvedValueOnce({
      data: { user: { identities: [{ id: "identity-1" }] }, session: { access_token: "token" } },
      error: null,
    });
    await user.click(screen.getByRole("button", { name: "sign up" }));
    expect(document.body.dataset.outcome).toBe("signed_in");
  });
});
