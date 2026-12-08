"use client";

import { Eye, EyeOff, OctagonAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError, signIn } from "@/lib/api/client";
import { STOCK_BALANCES_PATH } from "@/components/shell/navigation";
import { useSessionStore } from "@/stores/session-store";

const signInSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type SignInValues = z.infer<typeof signInSchema>;

export function SignInForm() {
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const { register } = useForm<SignInValues>({
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    if (user) {
      router.replace(readReturnPath());
    }
  }, [router, user]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = signInSchema.safeParse({
      email: String(formData.get("email") ?? "").trim().toLowerCase(),
      password: String(formData.get("password") ?? ""),
    });
    if (!parsed.success) {
      setBanner(
        parsed.error.issues[0]?.message ?? "Enter a valid email address",
      );
      return;
    }
    setBanner(null);
    setPending(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
      router.replace(readReturnPath());
    } catch (error) {
      setBanner(
        error instanceof ApiError
          ? error.message
          : "Sign in failed. Try again.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <section
      aria-label="Sign in form"
      className="flex flex-col gap-5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-7 shadow-sm"
    >
      <div>
        <h2 className="font-title text-title-lg text-light-on-surface">
          Sign in to your account
        </h2>
        <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">
          Enter your company email and password to continue.
        </p>
      </div>

      {banner ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded bg-light-error-container px-3.5 py-2.5 text-light-on-error-container"
        >
          <OctagonAlert className="size-[18px] shrink-0" aria-hidden="true" />
          <span className="font-body text-body-sm">{banner}</span>
        </div>
      ) : null}

      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => void onSubmit(event)}
        noValidate
      >
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-email"
            className="font-label text-label-md text-light-on-surface"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name@northwind-storage.co.th"
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
            {...register("email")}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-password"
            className="font-label text-label-md text-light-on-surface"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-2 pr-10 pl-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              {...register("password")}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
              onClick={() => setShowPassword((current) => !current)}
            >
              {showPassword ? (
                <EyeOff className="size-[18px]" aria-hidden="true" />
              ) : (
                <Eye className="size-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex w-full items-center justify-center rounded bg-light-primary px-4 py-2.5 text-light-on-primary transition-colors duration-100 ease-out hover:bg-light-primary-container focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
          >
            <span className="font-label text-label-lg">
              {pending ? "Signing in…" : "Sign in"}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}

function readReturnPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || next === "/" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/sign-in")) {
    return STOCK_BALANCES_PATH;
  }
  return next;
}
