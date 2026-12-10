import { describe, expect, it } from "vitest";
import { authErrorCopy } from "./authMessages";

describe("authErrorCopy", () => {
  it("maps confirmation, credentials, existing account, and rate-limit errors", () => {
    expect(authErrorCopy({ code: "email_not_confirmed" }, "signin").descKey).toBe(
      "auth.signin.emailNotConfirmed.desc",
    );
    expect(authErrorCopy({ message: "Email not confirmed" }, "signin").titleKey).toBe(
      "auth.signin.emailNotConfirmed.title",
    );
    expect(authErrorCopy({ code: "invalid_credentials" }, "signin")).toEqual({
      titleKey: "auth.signin.error",
      descKey: "auth.signin.invalidCredentials.desc",
    });
    expect(authErrorCopy({ message: "Invalid login credentials" }, "signin").descKey).toBe(
      "auth.signin.invalidCredentials.desc",
    );
    expect(authErrorCopy({ code: "user_already_exists" }, "signup").titleKey).toBe(
      "auth.signup.alreadyRegistered.title",
    );
    expect(authErrorCopy({ code: "email_exists" }, "signup").descKey).toBe(
      "auth.signup.alreadyRegistered.desc",
    );
    expect(authErrorCopy({ code: "over_email_send_rate_limit" }, "signup").descKey).toBe(
      "auth.signup.rateLimited.desc",
    );
  });

  it("falls back to the generic title for an unknown error", () => {
    expect(authErrorCopy({ code: "unexpected", message: "nope" }, "signin")).toEqual({
      titleKey: "auth.signin.error",
    });
    expect(authErrorCopy({ message: "network" }, "signup")).toEqual({
      titleKey: "auth.signup.error",
    });
  });
});
