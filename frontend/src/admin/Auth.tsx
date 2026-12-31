import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getSession, requestPasswordReset, resetPassword, signIn as apiSignIn, signOut as apiSignOut } from "./api";
import type { AdminSession } from "./types";
import { Logo } from "../components/Logo";

interface AdminAuthContextValue {
  user: AdminSession | null;
  loading: boolean;
  error: string;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSession()
      .then((session) => {
        if (active) setUser(session);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        const message = cause instanceof Error ? cause.message : "Could not verify the admin session.";
        if (message !== "Authentication required." && !message.startsWith("Session expired.")) {
          setError(message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setError("");
    setLoading(true);
    try {
      setUser(await apiSignIn(email.trim(), password));
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await apiSignOut();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, error, signIn, signOut }),
    [user, loading, error, signIn, signOut],
  );
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error("useAdminAuth must be used within AdminAuthProvider.");
  return context;
}

export function AdminLogin() {
  const { user, loading, error, signIn } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const location = useLocation();
  const returnTo = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  if (loading) return <main className="admin-screen"><p>Checking your session…</p></main>;
  if (user) return <Navigate to={returnTo || "/admin/dashboard"} replace />;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="admin-screen login-screen">
      <form className="admin-panel login-panel" onSubmit={handleSubmit}>
        <a className="brand" href="/">
          <Logo className="brand-mark" />
          <span>LEO Interior Designer</span>
        </a>
        <p className="eyebrow">Private studio access</p>
        <h1>Admin sign in</h1>
        <div className="form-field">
          <label htmlFor="admin-email">Email</label>
          <input id="admin-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        <div className="form-field">
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </div>
        {(formError || error) && <p className="form-status" data-state="error" role="alert">{formError || error}</p>}
        <button className="button" type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
        <Link className="text-link" to="/admin/forgot-password">Forgot your password?</Link>
      </form>
    </main>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setSending(true);
    try {
      const result = await requestPasswordReset(email.trim());
      setMessage(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request a password reset.");
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="admin-screen login-screen">
      <form className="admin-panel login-panel" onSubmit={submit}>
        <p className="eyebrow">Account recovery</p>
        <h1>Reset your password</h1>
        <p className="admin-muted">If your account exists, we’ll email a one-time reset link.</p>
        <div className="form-field"><label htmlFor="reset-email">Admin email</label><input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
        {message && <p className="form-status" role="status">{message}</p>}
        {error && <p className="form-status" data-state="error" role="alert">{error}</p>}
        <button className="button" type="submit" disabled={sending}>{sending ? "Sending…" : "Send reset link"}</button>
        <Link className="text-link" to="/admin">Back to sign in</Link>
      </form>
    </main>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      await resetPassword(token, password);
      navigate("/admin", { replace: true, state: { passwordReset: true } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reset your password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="admin-screen login-screen">
      <form className="admin-panel login-panel" onSubmit={submit}>
        <p className="eyebrow">Secure account access</p>
        <h1>Choose a new password</h1>
        <div className="form-field"><label htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
        <div className="form-field"><label htmlFor="confirm-password">Confirm password</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={12} value={confirm} onChange={(event) => setConfirm(event.target.value)} required /></div>
        {error && <p className="form-status" data-state="error" role="alert">{error}</p>}
        <button className="button" type="submit" disabled={saving || !token}>{saving ? "Updating…" : "Update password"}</button>
        {!token && <p className="form-status" data-state="error" role="alert">This reset link is incomplete.</p>}
      </form>
    </main>
  );
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAdminAuth();
  const location = useLocation();
  if (loading) return <main className="admin-screen"><p>Checking your session…</p></main>;
  if (!user) return <Navigate to="/admin" state={{ from: location }} replace />;
  return <>{children}</>;
}
