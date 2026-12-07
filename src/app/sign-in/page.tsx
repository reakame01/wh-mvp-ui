import { Warehouse } from "lucide-react";
import { SignInForm } from "@/components/auth/sign-in-form";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6">
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-11 items-center justify-center rounded-lg bg-light-primary text-light-on-primary shadow-sm">
            <Warehouse className="size-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Northwind Storage Co.
            </h1>
            <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
              Internal Warehouse Management & Stock Ledger
            </p>
          </div>
        </div>
        <SignInForm />
        <p className="text-center font-body text-body-sm text-light-on-surface-variant">
          Accounts are provisioned by your Warehouse Administrator.
        </p>
      </div>
    </main>
  );
}
