import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, Mail, Lock, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import { Separator } from "@/components/ui/separator";
import { Notice } from "@/components/patterns/Notice";
import { safeReturnTo } from "@/lib/authReturnTo";

export default function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const returnTo = safeReturnTo();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await base44.auth.register({ email, password });
      // Redirect to VerifyEmail — it handles OTP verification
      const params = new URLSearchParams();
      params.set("email", email);
      if (returnTo !== "/") params.set("returnTo", returnTo);
      navigate(`/verify-email?${params.toString()}`);
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    base44.auth.loginWithProvider("google", returnTo);
  };

  return (
    <AuthLayout
      icon={UserPlus}
      title="Create your account"
      subtitle="Sign up to get started"
      footer={
        <>
          Already have an account?{" "}
          <Link
            to={"/login" + (returnTo !== "/" ? "?returnTo=" + encodeURIComponent(returnTo) : "")}
            className="text-brand font-medium hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <Button
        intent="secondary"
        size="lg"
        className="w-full mb-6"
        onClick={handleGoogle}
      >
        <GoogleIcon className="icon-sm mr-2" />
        Continue with Google
      </Button>

      <div className="mb-6 flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="type-caption text-ink-secondary/70">or</span>
        <Separator className="flex-1" />
      </div>

      {error && (
        <Notice tone="danger" padding="sm" className="mb-4 type-caption">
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
          <Label htmlFor="password" className="type-label text-ink-primary">Password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 inset-y-0 my-auto icon-sm text-ink-tertiary" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-9"
              required
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm" className="type-label text-ink-primary">Confirm Password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 inset-y-0 my-auto icon-sm text-ink-tertiary" aria-hidden="true" />
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-9"
              required
            />
          </div>
        </div>
        <Button type="submit" intent="primary" size="lg" className="w-full" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="icon-sm mr-2 animate-spin" />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </Button>
        <p className="pt-2 text-center type-caption text-ink-tertiary">
          By creating an account, you agree to Yueora's{" "}
          <Link to="/legal/terms" className="text-ink-secondary hover:text-ink-primary underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link to="/legal/privacy" className="text-ink-secondary hover:text-ink-primary underline">
            Privacy Policy
          </Link>.
        </p>
      </form>
    </AuthLayout>
  );
}