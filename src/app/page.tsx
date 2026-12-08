export default function HomePage() {
  return (
    <section>
      <h1 className="font-headline text-headline-md text-light-on-surface">Home</h1>
      <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
        Stock balances, the movement ledger, and adjustments are in Inventory.
        Purchase orders and goods receipts are in Inbound. Sales orders and
        transfers are in Outbound. The dashboard comes in a later slice.
      </p>
    </section>
  );
}
