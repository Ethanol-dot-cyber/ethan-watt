import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Loader2, MailCheck } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/hooks/useAuth";
import { rememberNextPath, safePath } from "@/lib/next-path";

type Mode = "signin" | "signup" | "forgot";

const GoogleLogo = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
  </svg>
);

const Login = () => {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const next = safePath(params.get("next"));

  const [mode, setMode] = useState<Mode>("signin");
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<null | "email" | "google" | "lovable">(null);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<null | { kind: "confirm" | "reset"; email: string }>(null);

  if (!loading && user) return <Navigate to={next} replace />;

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setSentTo(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy("email");
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        rememberNextPath(next);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { first_name: firstName.trim() } },
        });
        if (error) throw error;
        if (!data.session) setSentTo({ kind: "confirm", email });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSentTo({ kind: "reset", email });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const oauth = async (provider: "google" | "lovable") => {
    setError(null);
    setBusy(provider);
    rememberNextPath(next);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) {
      setError("We couldn't sign you in. Please try again.");
    }
    setBusy(null);
  };

  const title = { signin: "Welcome back", signup: "Create your account", forgot: "Reset your password" }[mode];
  const providerButton = "h-11 w-full justify-center gap-2.5 px-3 text-sm font-medium";

  return (
    <div className="bg-hero">
      <div className="container flex min-h-[calc(100vh-4rem)] items-center justify-center py-12">
        <div className="w-full max-w-md rounded-[20px] border border-border bg-card p-7 shadow-lift sm:p-9">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Enter your email and we'll send you a link to set a new password."
              : "Sign in to save estimates and pick up where you left off."}
          </p>

          {sentTo ? (
            <div className="mt-6 rounded-2xl bg-secondary p-5" role="status">
              <MailCheck className="h-6 w-6 text-primary" aria-hidden="true" />
              <p className="mt-3 font-semibold">Check your email</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {sentTo.kind === "confirm"
                  ? `We sent a confirmation link to ${sentTo.email}. Open it to finish creating your account.`
                  : `If an account exists for ${sentTo.email}, a reset link is on its way.`}
              </p>
              <Button variant="link" className="mt-2 h-auto p-0" onClick={() => switchMode("signin")}>
                Back to login
              </Button>
            </div>
          ) : (
            <>
              {mode !== "forgot" && (
                <>
                  <div className="mt-6 space-y-3">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!!busy}
                      onClick={() => oauth("google")}
                      className={providerButton}
                      style={{ backgroundColor: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F" }}
                    >
                      {busy === "google" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <GoogleLogo />}
                      Continue with Google
                    </Button>
                    <Button type="button" variant="outline" disabled={!!busy} onClick={() => oauth("lovable")} className={providerButton}>
                      {busy === "lovable" ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <LovableMark className="h-[18px] w-[18px]" />
                      )}
                      Continue with Lovable
                    </Button>
                  </div>
                  <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    or with email
                    <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}

              <form onSubmit={submit} className={mode === "forgot" ? "mt-6 space-y-4" : "space-y-4"}>
                {mode === "signup" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="login-first-name">First name</Label>
                    <Input
                      id="login-first-name"
                      autoComplete="given-name"
                      required
                      maxLength={60}
                      placeholder="e.g. Ethan"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {mode !== "forgot" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password">Password</Label>
                      {mode === "signin" && (
                        <button
                          type="button"
                          onClick={() => switchMode("forgot")}
                          className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <Input
                      id="login-password"
                      type="password"
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      required
                      minLength={mode === "signup" ? 8 : undefined}
                      placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                )}

                {error && (
                  <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {error}
                  </p>
                )}

                <Button type="submit" className="h-11 w-full" disabled={!!busy}>
                  {busy === "email" && <Loader2 className="animate-spin" aria-hidden="true" />}
                  {{ signin: "Login", signup: "Create account", forgot: "Send reset link" }[mode]}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-muted-foreground">
                {mode === "signin" ? "New to MedEstimate? " : "Already have an account? "}
                <button
                  type="button"
                  onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
                  className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {mode === "signin" ? "Create an account" : "Login"}
                </button>
              </p>
            </>
          )}

          <p className="mt-6 text-center text-sm">
            <Link to="/#estimate" className="rounded-sm text-muted-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Continue without an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
