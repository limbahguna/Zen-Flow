export type AuthErrorLike = {
  code?: string | null;
  message?: string | null;
};

export type AuthErrorCopy = {
  titleKey: string;
  descKey?: string;
};

/** Maps a Supabase auth error to localized copy. Unknown errors fall back to the generic title. */
export function authErrorCopy(
  error: AuthErrorLike | null | undefined,
  surface: "signin" | "signup",
): AuthErrorCopy {
  const code = error?.code ?? "";
  const message = error?.message ?? "";

  if (code === "email_not_confirmed" || message === "Email not confirmed") {
    return {
      titleKey: "auth.signin.emailNotConfirmed.title",
      descKey: "auth.signin.emailNotConfirmed.desc",
    };
  }
  if (code === "invalid_credentials" || message === "Invalid login credentials") {
    return {
      titleKey: "auth.signin.error",
      descKey: "auth.signin.invalidCredentials.desc",
    };
  }
  if (code === "user_already_exists" || code === "email_exists") {
    return {
      titleKey: "auth.signup.alreadyRegistered.title",
      descKey: "auth.signup.alreadyRegistered.desc",
    };
  }
  if (code === "over_email_send_rate_limit") {
    return {
      titleKey: "auth.signup.rateLimited.title",
      descKey: "auth.signup.rateLimited.desc",
    };
  }

  return { titleKey: surface === "signup" ? "auth.signup.error" : "auth.signin.error" };
}
