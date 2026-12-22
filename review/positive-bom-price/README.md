# Remaining positive value from BOM Manager

Supersedes review/positive-value. No ERP patch is required.

Verified source: ilsungtech_erp/api/bom_manager.py:get_materials_info (USD price in the create/update BOM form), returning {item_code: {name, rate_usd, ...}}. The form uses the active USD buying Item Price; this does not use inventory valuation_rate or saved BOM component rates.

The production function reads pending positive_rows.left, then requests current prices in batches of 100 through the existing read-only get_materials_info endpoint. Value = left * rate_usd for both material categories. Missing, invalid, or inaccessible prices stay null with a warning. The quantity is not substituted for USD and amount already used to reduce loss is not used as a price.

Deployment: replace the complete index.ts of the existing Supabase production function with this folder's index.txt; Deploy updates; refresh the website and click Cập nhật in Loss. The ERP API account must be allowed to read BOM Manager (the endpoint uses its existing page permission check).

Validated: current-price multiplication, actual zero, missing/invalid rates, permission failure, pending window and API contracts, bundled function syntax and authentication/error regressions, desktop/mobile Loss chart regression. Live price retrieval still needs verification after deployment.
