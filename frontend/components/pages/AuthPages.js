"use client";
import { FormConsent } from "../PrivacyControls";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "../auth/AuthProvider";
import { BrandMark } from "../brand/BrandMark";
import { Icon } from "../icons/Icon";
import { api, getApiErrorMessage } from "../../lib/api";

export function AuthChoicePage() {
  return (
    <main className="choicePage">
      <div className="container">
        <div className="choiceHeader">
          <Link href="/">
            <BrandMark />
          </Link>
          <Link className="quietButton" href="/home">
            Browse without signing in <ArrowRight size={15} />
          </Link>
        </div>
        <div className="choiceIntro">
          <p className="sectionLabel">VaxInfo access</p>
          <h1 className="sectionHeading">How would you like to continue?</h1>
          <p className="sectionIntro">
            Use the path that matches your VaxInfo account. Public information
            stays open to everyone.
          </p>
        </div>
        <div className="choiceCards">
          <Link className="choiceCard" href="/register">
            <span className="choiceCardIcon">
              <Icon name="userPlus" size={23} />
            </span>
            <h2>Create an account</h2>
            <p>
              New to VaxInfo? Create a community account to keep your work and
              questions together.
            </p>
            <span className="choiceCardLink">
              Register <ArrowRight size={16} />
            </span>
          </Link>
          <Link className="choiceCard" href="/login">
            <span className="choiceCardIcon">
              <Icon name="login" size={23} />
            </span>
            <h2>Already have an account?</h2>
            <p>
              Sign in to continue with your narratives, assignments, resources,
              and account settings.
            </p>
            <span className="choiceCardLink">
              Sign in <ArrowRight size={16} />
            </span>
          </Link>
        </div>
      </div>
    </main>
  );
}

export function AuthFormPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const router = useRouter();
  const { login, register } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
  });

  const title = isRegister ? "Create your account." : "Welcome back.";
  const description = isRegister
    ? "Start with a community account. Staff roles are invitation only."
    : "Continue with your VaxInfo account.";

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegister) {
        await register({
          full_name: form.name,
          email: form.email,
          password: form.password,
          confirm_password: form.confirm,
        });
        router.push(`/verify-email?email=${encodeURIComponent(form.email)}`);
      } else {
        await login({ email: form.email, password: form.password });
        router.push("/workspace");
      }
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="authPage">
      <section className="authVisual">
        <div className="authVisualContent">
          <Link href="/" aria-label="VaxInfo home">
            <BrandMark inverse />
          </Link>
          <h2 className="authVisualTitle">Health made transparent.</h2>
          <p className="authVisualCopy">
            A careful workspace for real questions, human review, and the next
            useful step.
          </p>
        </div>
      </section>
      <section className="authFormArea">
        <div className="authFormWrap">
          <div className="authTopRow">
            <Link className="quietButton" href="/auth">
              <Icon name="arrowLeft" size={16} /> Back
            </Link>
            <Link className="quietButton" href="/home">
              Browse public information
            </Link>
          </div>
          <div className="authIntro">
            <p className="sectionLabel">
              {isRegister ? "Community access" : "Account access"}
            </p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          <form className="authForm" onSubmit={handleSubmit}>
            {error ? (
              <div className="formError" role="alert">
                {error}
              </div>
            ) : null}
            {isRegister ? (
              <label className="formField">
                <span className="formLabel">Full name</span>
                <span
                  className="formInput"
                  style={{ display: "flex", alignItems: "center", gap: 10 }}
                >
                  <UserRound size={17} color="var(--muted-text)" />
                  <input
                    aria-label="Full name"
                    value={form.name}
                    onChange={(event) => update("name", event.target.value)}
                    required
                    style={{
                      width: "100%",
                      border: 0,
                      outline: 0,
                      background: "transparent",
                    }}
                  />
                </span>
              </label>
            ) : null}
            <label className="formField">
              <span className="formLabel">Email address</span>
              <span
                className="formInput"
                style={{ display: "flex", alignItems: "center", gap: 10 }}
              >
                <Mail size={17} color="var(--muted-text)" />
                <input
                  aria-label="Email address"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                  required
                  style={{
                    width: "100%",
                    border: 0,
                    outline: 0,
                    background: "transparent",
                  }}
                  placeholder="Enter your email"
                />
              </span>
            </label>
            <label className="formField">
              <span className="formLabel">
                {isRegister ? "Password" : "Password"}
              </span>
              <span
                className="formInput"
                style={{ display: "flex", alignItems: "center", gap: 10 }}
              >
                <LockKeyhole size={17} color="var(--muted-text)" />
                <input
                  aria-label="Password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  value={form.password}
                  onChange={(event) => update("password", event.target.value)}
                  required
                  minLength={8}
                  style={{
                    width: "100%",
                    border: 0,
                    outline: 0,
                    background: "transparent",
                  }}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="quietButton"
                  style={{ minHeight: 36, padding: 0 }}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
              {isRegister ? (
                <span className="formHint">
                  Use 8 to 128 characters with uppercase, lowercase, a number,
                  and a special character.
                </span>
              ) : null}
            </label>
            {isRegister ? (
              <label className="formField">
                <span className="formLabel">Confirm password</span>
                <input
                  className="formInput"
                  type="password"
                  autoComplete="new-password"
                  value={form.confirm}
                  onChange={(event) => update("confirm", event.target.value)}
                  required
                  minLength={8}
                />
              </label>
            ) : (
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <Link className="textLink" href="/forgot-password">
                  Forgot password?
                </Link>
              </div>
            )}
            {isRegister && <FormConsent account />}
            <button className="primaryButton" type="submit" disabled={loading}>
              {loading
                ? "Connecting..."
                : isRegister
                  ? "Create account"
                  : "Sign in"}
              <ArrowRight size={16} />
            </button>
          </form>
          <div className="authFooter">
            {isRegister ? "Already have an account?" : "New to VaxInfo?"}
            <Link
              className="textLink"
              href={isRegister ? "/login" : "/register"}
            >
              {isRegister ? "Sign in" : "Create your account"}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export function PasswordResetPage() {
  const params = useParams();
  const router = useRouter();
  const token = Array.isArray(params?.token) ? params.token[0] : params?.token;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (token) {
        if (password !== confirm) throw new Error("Passwords do not match.");
        await api.confirmPasswordReset({ token, new_password: password });
        setSubmitted(true);
        window.setTimeout(() => router.push("/login"), 1000);
      } else {
        await api.requestPasswordReset({ email });
        setSubmitted(true);
      }
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SimpleAuthPage
      eyebrow={token ? "Choose a new password" : "Password recovery"}
      title={token ? "Set a new password." : "Reset your password."}
      description={
        token
          ? "Choose a new password for your VaxInfo account."
          : "Enter your email and we will send the next step for your account."
      }
      onSubmit={submit}
      loading={loading}
      error={error}
      notice={
        submitted
          ? token
            ? "Your password has been reset. Returning to sign in."
            : "If an account exists for that email, reset instructions are on the way."
          : ""
      }
      fields={
        token ? (
          <>
            <label className="formField">
              <span className="formLabel">New password</span>
              <input
                className="formInput"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
              />
            </label>
            <label className="formField">
              <span className="formLabel">Confirm new password</span>
              <input
                className="formInput"
                type="password"
                minLength={8}
                required
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
              />
            </label>
          </>
        ) : (
          <label className="formField">
            <span className="formLabel">Email address</span>
            <input
              className="formInput"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email"
              autoComplete="email"
            />
          </label>
        )
      }
      button={token ? "Reset password" : "Send reset instructions"}
    />
  );
}

export function VerifyEmailPage() {
  const { verifyEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("email");
    if (value) setEmail(value);
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await verifyEmail({ email, otp });
      setSubmitted(true);
      router.push("/workspace");
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setError("");
    try {
      await api.resendEmailVerification(email);
      setSubmitted(true);
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    }
  }

  return (
    <SimpleAuthPage
      eyebrow="Email verification"
      title="Verify your email."
      description="Enter the six digit code from your email to activate your account."
      onSubmit={submit}
      loading={loading}
      error={error}
      notice={submitted ? "Your email is verified. Welcome to VaxInfo." : ""}
      fields={
        <>
          <label className="formField">
            <span className="formLabel">Email address</span>
            <input
              className="formInput"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
          </label>
          <label className="formField">
            <span className="formLabel">Email verification code</span>
            <input
              className="formInput"
              inputMode="numeric"
              maxLength={6}
              minLength={6}
              pattern="[0-9]{6}"
              required
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
            />
          </label>
        </>
      }
      button="Verify email"
      secondary={
        <button
          className="quietButton"
          type="button"
          onClick={resend}
          disabled={!email}
        >
          Resend verification
        </button>
      }
    />
  );
}

export function InvitationPage() {
  const params = useParams();
  const tokenFromUrl = Array.isArray(params?.token)
    ? params.token[0]
    : params?.token;
  const { acceptInvitation } = useAuth();
  const router = useRouter();
  const [token, setToken] = useState(tokenFromUrl || "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await acceptInvitation({ token, password });
      setSubmitted(true);
      router.push("/workspace");
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SimpleAuthPage
      eyebrow="Staff invitation"
      title="Accept your invitation."
      description="Set a password to activate your approved VaxInfo staff account."
      onSubmit={submit}
      loading={loading}
      error={error}
      notice={
        submitted
          ? "Your invitation is accepted. You can now enter the workspace."
          : ""
      }
      fields={
        <>
          <label className="formField">
            <span className="formLabel">Invitation token</span>
            <input
              className="formInput"
              required
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="Paste your invitation token"
              readOnly={Boolean(tokenFromUrl)}
            />
          </label>
          <label className="formField">
            <span className="formLabel">Password</span>
            <input
              className="formInput"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Choose a password"
              autoComplete="new-password"
            />
          </label>
          <label className="formField">
            <span className="formLabel">Confirm password</span>
            <input
              className="formInput"
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
            />
          </label>
        </>
      }
      button="Accept invitation"
    />
  );
}

export function SessionExpiredPage() {
  return (
    <SimpleAuthPage
      eyebrow="Session ended"
      title="Your session has ended."
      description="For your security, sign in again to continue using VaxInfo."
      fields={
        <div className="noticePanel">
          <LockKeyhole size={18} />
          <span>
            Your local workspace is safe. Sign in again when you are ready.
          </span>
        </div>
      }
      button="Sign in again"
      buttonHref="/login"
    />
  );
}

function SimpleAuthPage({
  eyebrow,
  title,
  description,
  fields,
  button,
  buttonHref,
  onSubmit,
  notice,
  secondary,
  error,
  loading = false,
}) {
  const content = (
    <>
      {notice ? (
        <div className="formNotice">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      ) : null}
      {error ? (
        <div className="formError" role="alert">
          {error}
        </div>
      ) : null}
      {fields}
      {buttonHref ? (
        <Link className="primaryButton" href={buttonHref}>
          {button}
          <ArrowRight size={16} />
        </Link>
      ) : (
        <button className="primaryButton" type="submit" disabled={loading}>
          {loading ? "Working..." : button}
          <ArrowRight size={16} />
        </button>
      )}
      {secondary}
    </>
  );

  return (
    <main className="authPage">
      <section className="authVisual">
        <div className="authVisualContent">
          <Link href="/">
            <BrandMark inverse />
          </Link>
          <h2 className="authVisualTitle">A clear next step.</h2>
          <p className="authVisualCopy">
            VaxInfo keeps access, privacy, and recovery visible.
          </p>
        </div>
      </section>
      <section className="authFormArea">
        <div className="authFormWrap">
          <div className="authTopRow">
            <Link className="quietButton" href="/auth">
              <Icon name="arrowLeft" size={16} /> Back
            </Link>
            <Link className="quietButton" href="/home">
              Browse public information
            </Link>
          </div>
          <div className="authIntro">
            <p className="sectionLabel">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {onSubmit ? (
            <form className="authForm" onSubmit={onSubmit}>
              {content}
            </form>
          ) : (
            <div className="authForm">{content}</div>
          )}
          <div className="authFooter">
            <Link className="textLink" href="/login">
              Return to sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
