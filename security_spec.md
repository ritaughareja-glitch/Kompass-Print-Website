# Security Specification & Threat Model — Kompass Print

## 1. Data Invariants

1. **Identity & Privilege Separation**: Users may only create/update their own `/users/{userId}` document with `role == 'client'`. Only the bootstrapped admin (`kompassjpr@gmail.com` with `email_verified == true`) or documents explicitly present in `/admins/{uid}` possess administrative privileges.
2. **PII Isolation**: User contact details, shipping addresses, and 2FA TOTP secrets reside strictly in `/users/{userId}/private/{docId}` and are readable/writable only by the owning verified user or an admin.
3. **Catalog & Pricing Integrity**: Only admins can create, update, or delete `/products/{productId}` records, preventing client-side price or stock tampering.
4. **CRM & Lead Privacy**: Anyone (including prospective B2B buyers) may submit a validated bulk order inquiry (`status == 'New'`), but reading, listing, updating status, or deleting leads is restricted exclusively to admins or the verified submitting owner.
5. **Order & Shipping State Integrity**: Orders created by verified customers must start in `shippingStatus == 'Order Confirmed'` with `userId == request.auth.uid`; only admins may advance shipping milestones (`In Production`, `Shipped`, `Delivered`), assign tracking numbers, or alter payment status.
6. **Terminal State Protection**: Delivered orders (`shippingStatus == 'Delivered'`) and archived leads (`status == 'Archived'`) cannot be modified by non-admin callers.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.
8. **Storefront CMS Protection**: Public visitors may read `/siteContent/{docId}`, while all creates, updates, and deletes require `isAdmin()`, strict schema/size bounds, and `updatedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Assigned Admin Role**: `POST /users/attacker123` with `{ role: "admin", ... }` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on User Profile**: `POST /users/user1` with `{ ..., isSuperAdmin: true }` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: Authenticated `userA` attempting `GET /users/userB/private/profile` -> `PERMISSION_DENIED`.
4. **Unverified Email Spoofing**: Token with `email: "kompassjpr@gmail.com"` and `email_verified: false` attempting admin write -> `PERMISSION_DENIED`.
5. **Product Price Tampering**: Non-admin user attempting `UPDATE /products/prod_1` with `{ unitPrice: 0.01 }` -> `PERMISSION_DENIED`.
6. **Lead Scraping List Query**: Unauthenticated or non-admin user attempting `LIST /leads` -> `PERMISSION_DENIED`.
7. **Lead Status Bypass on Create**: Submitting `POST /leads/lead_1` with `{ status: "Won" }` -> `PERMISSION_DENIED`.
8. **Order Spoofing**: `userA` creating `/orders/ord_1` with `{ userId: "userB" }` -> `PERMISSION_DENIED`.
9. **Customer Self-Shipping Bypass**: Customer updating their own `/orders/ord_1` with `{ shippingStatus: "Delivered" }` -> `PERMISSION_DENIED`.
10. **ID Poisoning / Resource Exhaustion**: Writing `/leads/` with a 500-char non-alphanumeric ID or 50KB `projectBrief` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Creating a lead or order with a backdated client timestamp `createdAt != request.time` -> `PERMISSION_DENIED`.
12. **Blanket Analytics Read**: Non-admin user attempting `LIST /analyticsEvents` -> `PERMISSION_DENIED`.
13. **Unauthorized CMS Defacement**: Non-admin user attempting `UPDATE /siteContent/main` -> `PERMISSION_DENIED`.
