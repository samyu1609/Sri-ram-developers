# SRI RAM CITY – ROLE & PERMISSION MATRIX (RERA ESTATE ERP)

## 1. System Roles

1. **`SUPER_ADMIN`**: Platform governance, super-admin role assignment, system oversight, and full permissions (`*`).
2. **`ADMIN`**: Layout project creation, plot inventory CRUD & overrides, buyer KYC & conveyance document verification, registration updates, employee management.
3. **`ACCOUNTS`**: Payment receipt verification (`VERIFIED`/`REJECTED`/`REFUNDED`), milestone balance reconciliation, RERA partner verification, single-level 2%–5% brokerage calculation & payout, audit inspection.
4. **`SALES_EXEC`**: Enquiry CRM, site visit coordination, soil health report updates, post-sale estate add-on tracking, walk-in buyer intake & assisted plot booking/payment submission. Cannot verify payments, calculate brokerage, verify KYC, or mutate plot prices.
5. **`RERA_AGENT`**: TNRERA-licensed Channel Partner scoped strictly to own partner profile, attributed direct plot bookings, and own single-level brokerage ledger.
6. **`CUSTOMER`**: Property buyer / registered prospect able to browse public layouts/approvals, maintain own Buyer KYC profile, block/book available plots, submit milestone receipts, view own conveyance vault, and track post-sale estate add-ons.

---

## 2. Granular Permission Mapping

| Capability / API Operation | `CUSTOMER` | `RERA_AGENT` | `SALES_EXEC` | `ACCOUNTS` | `ADMIN` | `SUPER_ADMIN` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Browse Layout Projects & Plots** | Yes | Yes | Yes | Yes | Yes | Yes |
| **Create / Edit Layout Projects & Plots** | No | No | No | No | Yes | Yes |
| **Manage Buyer KYC Profile** | Own | No | Create | Read | Verify | Yes |
| **Block / Book Plot (Concurrency Locked)** | Own | No | Assist | Assist | Yes | Yes |
| **Advance Booking -> `REGISTERED` (Deed/Patta)** | No | No | No | Yes | Yes | Yes |
| **Submit Milestone Payment Receipt** | Own | No | Yes | Yes | Yes | Yes |
| **Verify Payment Receipt / Issue Refund** | No | No | No | Yes | Yes | Yes |
| **Register as Channel Partner** | Self | Own | View | View | View | Yes |
| **Verify RERA Partner & Calculate Brokerage** | No | No | No | Yes | Yes | Yes |
| **View Brokerage Ledger** | No | Own | No | All | All | All |
| **Upload Sale Agreement / Patta / EC / Sale Deed** | No | No | Yes | Yes | Yes | Yes |
| **View Private KYC / Deed Vault** | Own | No | Yes | Yes | Yes | Yes |
| **Track Soil Health & Estate Add-ons** | Own | No | Yes | Read | Yes | Yes |
| **Inspect Regulatory Audit Logs** | No | No | No | Yes | Yes | Yes |
| **Assign System Roles** | No | No | No | No | Non-Super | All Roles |
