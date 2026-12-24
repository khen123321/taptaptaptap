# Additional isolated regression tests (not executed)

The baseline deliberately has no authorized runtime role. After identity and
grants are approved, provision a disposable test role, not the migration owner.
Use synthetic fixtures only. Test:

- Products: published-only public reads, draft isolation, costs inaccessible,
  SKU/slug uniqueness, Buy 1/2, bulk and mix-and-match snapshots.
- Sales: pending has no stock change; complete once; edit completed restrictions;
  cancellation and soft-delete restore once; direct deductions do not change revenue.
- Payments: optional references, duplicate reference rejection and exact amounts.
- Inventory: restock receipt and ledger atomicity; two concurrent sessions
  removing the last unit must yield one success and one rejection. Retry the
  same idempotency key and verify one movement. Use separate connections.
- Analytics: valid event constraints and private reporting.
- Maps: public visibility and city aggregation, no private notes, coordinate bounds.
- Compare historical prices, costs, quantities, timestamps, IDs and sale numbers
  before and after a populated upgrade. Check Asia/Manila midnight boundaries.
- Verify old and new app interfaces, unauthorized grants and failed transaction
  rollback before release. Test the reset routine only on disposable data.

These are release gates, not completed tests. Authentication stubs prevent
meaningful authorized mutation tests until the identity design is approved.
