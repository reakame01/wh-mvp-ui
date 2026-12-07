export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section>
      <h1 className="font-headline text-headline-md text-light-on-surface">{title}</h1>
      <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
        {description}
      </p>
    </section>
  );
}

export function NoPermissionPanel() {
  return (
    <section
      role="status"
      aria-label="No permission"
      className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-sm"
    >
      <h1 className="font-headline text-headline-md text-light-on-surface">
        No permission
      </h1>
      <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
        Your account cannot open this page. Ask an administrator if you need
        access.
      </p>
    </section>
  );
}
