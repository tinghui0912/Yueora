import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Lock, Loader2, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AuthShell from "@/components/auth/AuthShell";
import GoogleIcon from "@/components/GoogleIcon";
import { Separator } from "@/components/ui/separator";
import { Notice } from "@/components/patterns/Notice";
import { Surface } from "@/components/patterns/Surface";
import { safeReturnTo } from "@/lib/authReturnTo";
import { useAuth } from "@/lib/AuthContext";
import {
  setPendingMfaChallenge,
  signInWithPasswordForAuth,
  signInWithProvider,
} from "@/lib/authMfaFlow";
import { usePrototypeStore } from "@/stores/prototypeStore";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { loginViaDemo } = useAuth();
  const returnTo = safeReturnTo();
  const destination = returnTo && returnTo !== "/" && returnTo !== "/login" ? returnTo : "/practice";

  const mfaRouteForDestination =
    destination !== "/practice" ? `/mfa?returnTo=${encodeURIComponent(destination)}` : "/mfa";

  const handleDemoLogin = () => {
    if (!import.meta.env.DEV) return;
    const totpEnabled = Boolean(usePrototypeStore.getState().account?.mfa?.totp);
    if (totpEnabled) {
      setPendingMfaChallenge({
        mode: "prototype",
        email: usePrototypeStore.getState().account?.email || "you@example.com",
        next_step: "verify",
        mfa_methods: ["totp"],
      });
      navigate(mfaRouteForDestination);
      return;
    }
    loginViaDemo();
    navigate(destination);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await signInWithPasswordForAuth(email, password);
      if (result?.mfa_required || (result?.mfa_session_token && !result?.access_token)) {
        setPendingMfaChallenge(result);
        navigate(mfaRouteForDestination);
        return;
      }
      window.location.href = destination;
    } catch (err) {
      if (import.meta.env.DEV) {
        // In local development without Base44 cloud backend, respect prototype TOTP state
        console.warn("Base44 cloud auth not reached in DEV, entering local prototype sign-in:", err);
        const totpEnabled = Boolean(usePrototypeStore.getState().account?.mfa?.totp);
        if (totpEnabled) {
          setPendingMfaChallenge({
            mode: "prototype",
            email: email || usePrototypeStore.getState().account?.email || "you@example.com",
            next_step: "verify",
            mfa_methods: ["totp"],
          });
          navigate(mfaRouteForDestination);
          return;
        }
        loginViaDemo(email);
        window.location.href = destination;
        return;
      }
      // Production: never fall back to demo. Show real error, remain unauthenticated.
      setError(err?.message || "Invalid email or password. Please check your credentials and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    try {
      await signInWithProvider("google", destination);
    } catch {
      try {
        base44.auth.loginWithProvider("google", destination);
      } catch {
        if (import.meta.env.DEV) {
          handleDemoLogin();
          return;
        }
        setError("Unable to connect to Google authentication provider. Please try email login or check your connection.");
      }
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to your Yueora music space"
      dataQa="login-shell"
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            to={"/register" + (destination !== "/practice" ? "?returnTo=" + encodeURIComponent(destination) : "")}
            className="text-brand font-medium hover:underline"
          >
            Create one
          </Link>
        </>
      }
    >
      {/* Local Preview / Demo Bypass Banner (DEV only) */}
      {import.meta.env.DEV && (
        <Surface tone="canvas" padding="md" className="mb-6 text-left">
          <div className="flex items-center gap-1.5 type-caption text-brand">
            <Sparkles className="icon-sm shrink-0" aria-hidden="true" />
            <span>本地开发与重构效果预览</span>
          </div>
          <p className="mt-1 type-caption text-ink-secondary">
            本地未连接云端 Base44 账户时，可直接一键免登录进入完整曲库，体验本次重构的乐谱纸张质感、演奏工作区与记忆留存。
          </p>
          <Button
            intent="primary"
            size="md"
            className="mt-3 w-full"
            onClick={handleDemoLogin}
          >
            <span>进入本地演示曲库 (直接预览) →</span>
          </Button>
        </Surface>
      )}

      <Button
        intent="secondary"
        size="lg"
        className="w-full mb-5"
        onClick={handleGoogle}
      >
        <GoogleIcon className="icon-sm mr-2" />
        Continue with Google
      </Button>

      <div className="mb-5 flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="type-caption text-ink-tertiary">or email</span>
        <Separator className="flex-1" />
      </div>

      {error && (
        <Notice tone="danger" padding="sm" role="alert" className="mb-4 type-caption">
          {error}
        </Notice>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-left">
        <div className="space-y-1.5">
          <Label htmlFor="email" className="type-label text-ink-primary">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 inset-y-0 my-auto icon-sm text-ink-tertiary" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-9"
              required
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="type-label text-ink-primary">Password</Label>
            <Link to="/forgot-password" className="type-caption text-brand hover:underline">
              Forgot?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 inset-y-0 my-auto icon-sm text-ink-tertiary" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-9"
              required
            />
          </div>
        </div>
        <Button
          type="submit"
          intent="primary"
          size="lg"
          className="w-full"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="icon-sm mr-2 animate-spin" />
              Logging in…
            </>
          ) : (
            "Log in"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
