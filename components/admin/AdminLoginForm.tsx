export function AdminLoginForm({ action, usernameLogin = false }: { action: string | ((form: FormData) => void | Promise<void>); usernameLogin?: boolean }) {
  return (
    <form action={action} method={typeof action === "string" ? "post" : undefined} className="mt-6 grid gap-4">
      <label className="grid gap-2 text-sm font-bold theme-text">
        {usernameLogin ? "Username" : "Email"}
        <input name={usernameLogin ? "username" : "email"} type={usernameLogin ? "text" : "email"} required autoComplete={usernameLogin ? "username" : "email"}
          className="min-h-12 rounded-md border theme-border bg-[var(--surface-secondary)] px-4 text-sm theme-text outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[#00A8C0]/25" />
      </label>
      <label className="grid gap-2 text-sm font-bold theme-text">
        Password
        <input name="password" type="password" required autoComplete="current-password"
          className="min-h-12 rounded-md border theme-border bg-[var(--surface-secondary)] px-4 text-sm theme-text outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[#00A8C0]/25" />
      </label>
      <button className="inline-flex min-h-12 items-center justify-center rounded-md border border-[var(--accent)] bg-[var(--accent)] px-5 text-sm font-bold text-[var(--button-primary-text)] transition hover:bg-[var(--accent-hover)]">
        Sign In
      </button>
    </form>
  );
}
