# Loss source integration

Verified against ilsungtech/ilsungtech_erp master commit f2f6620184c8636a831024b8a678e124eb0dea2e.

Source: ilsungtech_erp/api/unplan_loss.py and ilsungtech_erp/public/js/unplan_loss_report.js.

- get_unplan_loss supports period=custom, date=start, to_date=end. It does not accept from_date. period=closing uses the closing period bounds.
- _daily exports daily.series[].key and by_line (USD). Dashboard now forwards these buckets directly; heatmap needs no separate day requests.
- _positive_used exports positive_rows[].left (remaining quantity), kind, model, state, file_date. The ERP UI displays left only for state="Còn dương"; replaced or exhausted rows are excluded here too.
- positive_rows.amount is money already used to reduce loss, valued at the issued lot price. It is not remaining surplus value. Top 7 therefore ranks remaining quantities, with SL as unit. No estimated USD is displayed.

## Deploy API

The website build does not deploy Supabase functions.

Open the production Edge Function in the existing Supabase project. Replace all contents of its index.ts with the complete index.txt in this folder, then Deploy updates. This bundle contains all local imports and retains the existing authentication/origin checks. It contains no credentials.

After deployment, refresh the Loss page and click Cập nhật to bypass cached responses. Confirm the heatmap and Rear / Vật liệu nhỏ positive selectors against the same date window in ERP.

Validated with operations-api, pending-window, pending-errors, line-confirm tests and desktop/mobile Loss browser checks. Live ERP values still require verification after the API deployment.
