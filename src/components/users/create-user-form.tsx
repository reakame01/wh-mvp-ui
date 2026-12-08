"use client";

import { Circle, CircleCheck, Eye, EyeOff, Info, ShieldCheck, UserPlus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { ApiError } from "@/lib/api/client";
import { createUser, type UserRole } from "@/lib/api/users";

const USER_ROLES = ["Staff", "Manager", "Viewer", "Admin"] as const;

const createUserSchema = z.object({
  fullName: z.string().trim().min(1, "Enter a full name"),
  email: z.email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(USER_ROLES),
});

const ROLE_OPTIONS: {
  value: UserRole;
  label: string;
  title: string;
  description: string;
}[] = [
  {
    value: "Staff",
    label: "STAFF — Warehouse operator",
    title: "STAFF",
    description:
      "View stock, orders, and master data. Pick & ship sales orders; dispatch & receive transfers.",
  },
  {
    value: "Manager",
    label: "MANAGER — Operations & inventory manager",
    title: "MANAGER",
    description:
      "All Staff permissions plus stock adjustments, reversals, PO/GRN/SO approvals, master data edits, and audit log.",
  },
  {
    value: "Viewer",
    label: "VIEWER — Read-only",
    title: "VIEWER",
    description: "Read-only access to stock, orders, and master data.",
  },
  {
    value: "Admin",
    label: "ADMIN — System administrator",
    title: "ADMIN",
    description:
      "Full operational and governance access, including creating new user accounts.",
  },
];

const EMPTY_FORM = {
  fullName: "",
  email: "",
  password: "",
  role: "Staff" as UserRole,
};

export function CreateUserForm() {
  const fullNameRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(EMPTY_FORM.fullName);
  const [email, setEmail] = useState(EMPTY_FORM.email);
  const [password, setPassword] = useState(EMPTY_FORM.password);
  const [role, setRole] = useState<UserRole>(EMPTY_FORM.role);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const passwordReady = password.length >= 8;

  const clearForm = () => {
    setFullName(EMPTY_FORM.fullName);
    setEmail(EMPTY_FORM.email);
    setPassword(EMPTY_FORM.password);
    setRole(EMPTY_FORM.role);
    setShowPassword(false);
    setError(null);
  };

  const onReset = () => {
    clearForm();
    setSuccess(null);
  };

  const onCreateAnother = () => {
    onReset();
    fullNameRef.current?.focus();
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = createUserSchema.safeParse({
      fullName,
      email: email.trim().toLowerCase(),
      password,
      role,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a full name");
      return;
    }

    setError(null);
    setPending(true);
    try {
      const created = await createUser(parsed.data);
      setSuccess(
        `${created.fullName} (${created.email}) was created with role ${created.role}.`,
      );
      clearForm();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not create the user. Try again.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Create user
          </h1>
          <p className="mt-0.5 font-body text-body-md text-light-on-surface-variant">
            Provision a new Northwind Storage Co. operator, manager, or administrator account.
          </p>
        </div>
        <span
          role="status"
          className="inline-flex items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1 font-mono text-mono-sm text-light-on-surface-variant"
        >
          <ShieldCheck className="size-4" aria-hidden="true" />
          ADMIN ACCESS ONLY
        </span>
      </div>

      {success ? (
        <section
          aria-live="polite"
          className="flex max-w-4xl items-start justify-between gap-4 rounded-lg border border-light-secondary/30 bg-light-secondary-container p-4"
        >
          <div className="flex items-start gap-3">
            <CircleCheck
              className="mt-0.5 size-[22px] shrink-0 text-light-on-secondary-container"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-title text-title-sm text-light-on-secondary-container">
                User account created
              </h2>
              <p className="mt-0.5 font-body text-body-md text-light-on-secondary-container">
                {success}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="shrink-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            onClick={onCreateAnother}
          >
            Create another
          </button>
        </section>
      ) : null}

      <div className="grid max-w-5xl grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section
          aria-label="Create user form"
          className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-sm lg:col-span-7"
        >
          <div className="border-b border-light-outline-variant px-6 py-4">
            <h2 className="font-title text-title-md text-light-on-surface">
              Account details
            </h2>
            <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">
              All fields are required. Share the initial password with the user securely.
            </p>
          </div>

          <form className="flex flex-col gap-5 p-6" noValidate onSubmit={(event) => void onSubmit(event)}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-fullname" className="font-label text-label-md text-light-on-surface">
                Full name
              </label>
              <input
                ref={fullNameRef}
                id="user-fullname"
                value={fullName}
                placeholder="e.g. Kanyawee Charoenporn"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
                onChange={(event) => setFullName(event.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-email" className="font-label text-label-md text-light-on-surface">
                Work email
              </label>
              <input
                id="user-email"
                type="email"
                autoComplete="off"
                value={email}
                placeholder="name@northwindstorage.co.th"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-password" className="font-label text-label-md text-light-on-surface">
                Initial password
              </label>
              <div className="relative">
                <input
                  id="user-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-2 pr-10 pl-3 font-mono text-mono-md text-light-on-surface placeholder:font-body placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-light-on-surface-variant hover:text-light-on-surface"
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? (
                    <EyeOff className="size-[18px]" aria-hidden="true" />
                  ) : (
                    <Eye className="size-[18px]" aria-hidden="true" />
                  )}
                </button>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                {passwordReady ? (
                  <CircleCheck className="size-4 text-light-secondary" aria-hidden="true" />
                ) : (
                  <Circle className="size-4 text-light-on-surface-variant" aria-hidden="true" />
                )}
                <span
                  className={`font-body text-body-sm ${passwordReady ? "text-light-secondary" : "text-light-on-surface-variant"}`}
                >
                  At least 8 characters required
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-role" className="font-label text-label-md text-light-on-surface">
                Assigned role
              </label>
              <select
                id="user-role"
                value={role}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                onChange={(event) => setRole(event.target.value as UserRole)}
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {error ? (
              <p className="font-body text-body-sm text-light-error">{error}</p>
            ) : null}

            <div className="flex items-center justify-end gap-3 border-t border-light-outline-variant pt-3">
              <button
                type="button"
                className="inline-flex items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:outline-none"
                onClick={onReset}
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center justify-center gap-1.5 rounded bg-light-primary px-4 py-2 text-light-on-primary hover:bg-light-primary-container focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:outline-none disabled:opacity-50"
              >
                <UserPlus className="size-[18px]" aria-hidden="true" />
                <span className="font-label text-label-lg">
                  {pending ? "Creating…" : "Create user"}
                </span>
              </button>
            </div>
          </form>
        </section>

        <aside aria-label="Role permissions reference" className="flex flex-col gap-4 lg:col-span-5">
          <div className="flex flex-col gap-4 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-light-on-surface">
                Role capabilities
              </h2>
              <span className="inline-flex items-center rounded-sm bg-light-surface-container px-2 py-0.5 font-mono text-mono-sm text-light-on-surface-variant">
                {role.toUpperCase()}
              </span>
            </div>
            <div className="flex flex-col gap-3">
              {ROLE_OPTIONS.map((option) => {
                const selected = option.value === role;
                return (
                  <div
                    key={option.value}
                    className={
                      selected
                        ? "rounded border border-light-primary bg-light-primary-tint/40 p-3"
                        : "rounded border border-light-outline-variant bg-light-surface-container-lowest p-3"
                    }
                  >
                    <p className="font-title text-title-sm text-light-on-surface">
                      {option.title}
                    </p>
                    <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">
                      {option.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4">
            <Info className="mt-0.5 size-[18px] shrink-0 text-light-on-surface-variant" aria-hidden="true" />
            <p className="font-body text-body-sm text-light-on-surface-variant">
              User directory listing and account editing are not included in this MVP release. All newly created users are recorded in the audit log.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
