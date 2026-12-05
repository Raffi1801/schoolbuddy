"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get("redirect");

  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [pin, setPin] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  const switchMode = (newMode: "login" | "signup" | "forgot") => {
    setMode(newMode);
    setError("");
    setSuccess("");
    setPin("");
    setShowPassword(false);

    if (newMode === "signup" || newMode === "forgot") {
      setDemoCode("1234");
      setOtp("1234");
    } else {
      setDemoCode(null);
      setOtp("");
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;

    if (showPassword) {
      setPin(val);
      return;
    }

    if (val.length < pin.length) {
      setPin(pin.slice(0, val.length));
    } else if (val.length > pin.length) {
      const added = val.slice(pin.length);
      setPin((pin + added).slice(0, 32));
    }
  };

  const handleSendOtp = async () => {
    setError("");
    setSuccess("");

    const cleaned = phone.replace(/\D/g, "").slice(-10);
    if (!cleaned || cleaned.length !== 10) {
      setError("Please enter a valid 10-digit mobile number before requesting an OTP.");
      return;
    }

    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_otp",
          phone: cleaned,
          purpose: mode === "forgot" ? "forgot" : "signup",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate OTP.");
      }

      const code = String(data.debugOtp || "1234");
      setDemoCode(code);
      setOtp(code);
      setSuccess(`Temporary demo OTP generated for +91 ${cleaned}`);
    } catch (err: any) {
      setError(err.message || "Failed to send OTP.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const action = mode === "forgot" ? "reset_pin" : mode;

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          name: mode === "signup" ? name : undefined,
          phone,
          otp: mode !== "login" ? otp : undefined,
          pin,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Request failed.");
      }

      if (mode === "forgot") {
        setSuccess("Password updated successfully! You can now sign in.");
        setTimeout(() => switchMode("login"), 1500);
        return;
      }

      if (data.user) {
        localStorage.setItem("sb_auth_user", JSON.stringify(data.user));
        localStorage.setItem("sb_current_user", JSON.stringify(data.user));

        if (redirectPath && redirectPath.startsWith("/")) {
          router.push(redirectPath);
        } else if (data.user.role === "admin") {
          router.push("/admin");
        } else {
          router.push("/account");
        }
      }
    } catch (err: any) {
      setError(err.message || "An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const hasPhoneInput = phone.trim().length > 0;
  const hasPinInput = pin.length > 0;

  return (
    <div className="relative min-h-screen bg-slate-950 flex items-center justify-center p-4 text-slate-100 overflow-hidden">
      {/* Ambient Blurred Backdrop for Mobile (prevents harsh black bars) */}
      <video
        autoPlay
        loop
        muted
        playsInline
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover scale-110 blur-xl opacity-50 pointer-events-none md:hidden"
      >
        <source src="/videos/login-bg.mp4" type="video/mp4" />
      </video>

      {/* Main Looping Background Video: Zoomed-out (object-contain) on mobile, full-bleed on desktop */}
      <video
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        poster="/images/schoolbuddy.jpg"
        className="absolute inset-0 h-full w-full object-contain md:object-cover pointer-events-none"
      >
        <source src="/videos/login-bg.mp4" type="video/mp4" />
      </video>

      {/* Light Overlay */}
      <div className="absolute inset-0 bg-black/20 pointer-events-none" />

      {/* Outer Card Always 100% Transparent */}
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/25 bg-transparent p-8 backdrop-blur-none [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">
        <div className="text-center mb-6">
          <p className="text-xs uppercase font-extrabold tracking-wider text-cyan-300 mb-1">
            SchoolBuddy Parent Portal
          </p>
          <h1 className="text-2xl font-black text-white tracking-tight">
            {mode === "login" && "Parent Sign In"}
            {mode === "signup" && "Create Parent Account"}
            {mode === "forgot" && "Reset Security Password"}
          </h1>
          <p className="text-sm text-slate-100 mt-1">
            {mode === "login" && "Enter your 10-digit mobile number and password"}
            {mode === "signup" && "Verify your mobile with OTP and set a password"}
            {mode === "forgot" && "Verify mobile with OTP and set a new password"}
          </p>
        </div>

        {/* Temporary Demo OTP Banner */}
        {demoCode && (
          <div className="mb-5 rounded-2xl border border-dashed border-cyan-300/70 bg-black/35 p-4 text-center">
            <span className="inline-block rounded-full bg-cyan-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 [text-shadow:none]">
              Demo Verification Code
            </span>
            <div className="my-1 font-mono text-3xl font-black tracking-[0.3em] text-cyan-300">
              {demoCode}
            </div>
            <p className="text-xs text-white font-medium">
              Temporary OTP auto-filled below for testing.
            </p>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-400/60 bg-rose-950/60 p-3 text-sm font-semibold text-rose-200">
            ⚠️ {error}
          </div>
        )}

        {success && !demoCode && (
          <div className="mb-4 rounded-xl border border-emerald-400/60 bg-emerald-950/60 p-3 text-sm font-semibold text-emerald-200">
            ✓ {success}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Student / Parent Name"
                className="w-full rounded-xl border border-white/35 bg-transparent p-3 text-white placeholder-white/60 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              />
            </div>
          )}

          {/* Mobile Number Box: Transparent when empty, 70% dark while entering details */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white mb-1">
              Mobile Number
            </label>
            <div className="flex gap-2">
              <div className="relative flex flex-1">
                <span
                  className={`inline-flex items-center px-4 rounded-l-xl border border-r-0 font-semibold text-sm transition-colors duration-200 ${
                    hasPhoneInput
                      ? "border-cyan-400/60 bg-slate-950/70 text-white"
                      : "border-white/35 bg-transparent text-white"
                  }`}
                >
                  +91
                </span>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  autoComplete="off"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  className={`w-full rounded-r-xl border p-3 font-mono text-white transition-colors duration-200 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400 ${
                    hasPhoneInput
                      ? "border-cyan-400/60 bg-slate-950/70"
                      : "border-white/35 bg-transparent"
                  }`}
                />
              </div>

              {mode !== "login" && (
                <button
                  type="button"
                  disabled={otpLoading || phone.length !== 10}
                  onClick={handleSendOtp}
                  className="px-4 py-3 bg-transparent hover:bg-black/30 border border-white/35 disabled:opacity-40 text-cyan-300 text-xs font-bold rounded-xl whitespace-nowrap transition cursor-pointer"
                >
                  {otpLoading ? "Sending..." : demoCode ? "Resend" : "Send OTP"}
                </button>
              )}
            </div>
          </div>

          {mode !== "login" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white mb-1">
                Verification OTP
              </label>
              <input
                type="text"
                required
                maxLength={4}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter 4-digit OTP"
                className="w-full rounded-xl border border-white/35 bg-transparent p-3 font-mono text-white placeholder-white/60 tracking-widest text-center text-lg focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              />
            </div>
          )}

          {/* Password Box: Transparent when empty, 70% dark while entering details */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white mb-1">
              {mode === "forgot" ? "New Password" : "Password"}
            </label>
            <div className="relative">
              <input
                type="text"
                required
                minLength={4}
                maxLength={32}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={showPassword ? pin : "*".repeat(pin.length)}
                onChange={handlePasswordChange}
                className={`w-full rounded-xl border p-3 pr-14 text-white tracking-widest text-center font-mono text-lg transition-colors duration-200 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400 ${
                  hasPinInput
                    ? "border-cyan-400/60 bg-slate-950/70"
                    : "border-white/35 bg-transparent"
                }`}
              />
              {pin.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold uppercase tracking-wider text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold uppercase tracking-wider text-xs rounded-xl shadow-lg shadow-cyan-500/25 transition duration-150 disabled:opacity-50 cursor-pointer [text-shadow:none]"
          >
            {loading
              ? "Processing..."
              : mode === "login"
              ? "Sign In"
              : mode === "signup"
              ? "Verify OTP & Create Account"
              : "Verify OTP & Save New Password"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/25 text-center text-sm space-y-2">
          {mode === "login" ? (
            <>
              <div>
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="text-xs font-semibold text-white/90 hover:text-cyan-300 cursor-pointer"
                >
                  Forgot your Password?
                </button>
              </div>
              <div className="text-white/90">
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className="font-bold text-cyan-300 hover:underline cursor-pointer"
                >
                  Register here
                </button>
              </div>
            </>
          ) : (
            <div className="text-white/90">
              Already registered?{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="font-bold text-cyan-300 hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-sm font-bold text-slate-400">
          Loading sign-in portal...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}