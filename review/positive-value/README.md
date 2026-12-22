# Top 7 remaining positive stock by USD value

Formula: positive_rows.left_amount = left * have["price"]. The pool price is the current ERP USD unit rate already used by _pool_state. The existing amount remains money already used to reduce loss and is unchanged.

Top 7 is sorted by remaining USD value, separately for Rear and small material. Missing USD values are excluded with an explicit warning rather than displayed as quantity or zero.

## Deployment order

1. ERP maintainer applies erp-positive-value.patch to ilsungtech_erp/api/unplan_loss.py, in _positive_used, then deploys/restarts ERP through its normal process. This adds left_price and left_amount; no existing fields change. The current GitHub account can read this private repo but cannot push to it (403).
2. Replace the complete index.ts of the existing Supabase production Edge Function with index.txt from this folder and Deploy updates. The complete bundle preserves authentication and all previous report support; it includes no credentials.
3. Refresh the dashboard and click Cập nhật on Loss. Verify the quantity and USD unit price against ERP and confirm both Rear and small-material filters.

Validation: extracted ERP _positive_used function with a fixture where money used differs from remaining quantity times price; operations API/window tests; bundled Edge Function syntax, pending error and Line Confirm tests; desktop/mobile browser Loss checks with quantities and USD values ordered differently.

The ERP file uses Python syntax newer than this workspace's Python 3.12 in unrelated code; the changed function was tested separately. Full ERP runtime validation remains for its deployment environment.
