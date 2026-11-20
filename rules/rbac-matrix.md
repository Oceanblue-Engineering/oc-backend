# RBAC Matrix — OceanBlue Backend

**Last updated:** 2026-11-20

> **Source of truth:** `OB-backend/src/routes/*.route.js`.
> This document is a reference for the role × module design. When a route changes, update this file too.

## Roles

The `Admin` model enum defines `owner`, `admin`, `manager`, `cashier`, `worker`, plus legacy roles (`kitchen`, `bar-counter`, `ktv-waiter`, `restaurant-waiter`). Only the first four are actively granted anywhere. `worker` and the legacy roles are accepted by `protect` but no route grants them.

## How enforcement works

1. `protect` — verifies the Bearer token, loads the admin document from MongoDB, checks the soft-delete flag, and sets `req.user = { id, role, locationId }`.
2. `permissionGranted(...roles)` — returns **403** when `req.user.role` is not in the list. It returns **401** when no role is present.
3. Every protected route must be `protect` followed by `permissionGranted`. A route with only `protect` is accessible to **any authenticated role** — this was the case for leads/projects/tickets until 2026-11-20.
4. Because `permissionGranted` reads the role from the database document on every request, role changes take effect **without re-login**.

## Final role × module matrix

Legend: **Full** = create/read/update/delete where those endpoints exist · **Read+C/U** = create/read/update but no delete · **Read+C** = create/read · **Read** = read only · **—** = no access.

| Module | owner | admin | manager | cashier |
|---|---|---|---|---|
| Account management (`/admin`) | Full | Read + create (non-privileged roles only) | — | — |
| Inventory (`/inventory`) | Full | Read + create/import | Full | — |
| Purchasing orders (`/purchase`) | Full | Read + create/update | Full | — |
| GRN (`/grn`) | Full | Full | **Full** *(added 2026-11-20)* | — |
| Warehouse / Storefront (`/warehouse`, `/storefront-*`) | Full | Read + create | Full | — |
| Location profile (`/location-profile`) | Read | Read | **Read** *(added 2026-11-20)* | Read |
| Transfer (`/transfer`) | Full | Read + create | Full | — |
| Suppliers (`/supplier-profile`) | Full | Read + create | Full | — |
| Township (`/townships`) | Full | Read + create/edit | Full | Read |
| Orders (`/order`) | Full | Read + create/status | Full | Read + create |
| Credits (`/credit-persona`, `/credit-record`) | Full | Read + create | Full | — |
| Expenses (`/expense`) | Full | Read + create | Full | — |
| Personal expenses (`/personal-expense`) | Full | — | — | — |
| Invoices (`/invoices`) | Full | Full | — | Full |
| Quotation categories (`/quotation-categories`) | Full | Full | Full | Read |
| Clients (`/clients`) | Full | Read + create/edit/logs | Full | — |
| Workers (`/workers`) | Full | Read + create/edit | Full | Read + create |
| Attendance (`/projects/:id/attendance`) | Full | Full | **Full** *(added 2026-11-20)* | — |
| Tool inventory (`/tools`) | Full | Full | Full | — |
| Project tool allocation (`/projects/:id/tools`) | Full | Full | Full | — |
| Shop settings (`/shop-settings`) | Full | Full | Full | — |
| Sale report / AI report / daily report | Full | Full | — | Full |
| AI chat (`/sale-report/ai-chat`) | Full | Full | — | Full |
| Delivery analytics (`/delivery-analytics`) | Full | Full | **Full** *(added 2026-11-20)* | — |
| Project analytics (`/projects/:id/*-summary`) | Full | Full | Full | — |
| Project tasks (`/projects/:id/tasks`) | Full | Full | Full | — |
| Lucky draw (`/lucky-draw`) | Full | Read + redemption | Full | Read + redemption |
| Stock audit logs (`/stock-audit-logs`) | Read | Read | Read | — |
| Activity logs (`/activity-logs`) | Read + cleanup | Read | — | — |
| Leads (`/leads`) | Full | Full | **Full** *(explicit guard added)* | — *(revoked 2026-11-20)* |
| Projects (`/projects`) | Full | Full | **Full** *(explicit guard added)* | — *(revoked 2026-11-20)* |
| Tickets (`/tickets`) | Full | Full | **Full** *(explicit guard added)* | — *(revoked 2026-11-20)* |

## Permission changes made on 2026-11-20

| Endpoint group | Before | After |
|---|---|---|
| `POST /admin/signup` role guard | admin could create any role, including `owner` (privilege escalation) | owner may create any role; admin is limited to `manager`/`cashier`/`worker` |
| `/grn` (5 routes) | owner, admin | owner, admin, **manager** |
| `/location-profile` GET (2 routes) | owner, admin, cashier | owner, admin, cashier, **manager** |
| `/delivery-analytics` (1 route) | owner, admin | owner, admin, **manager** |
| `/projects/:projectId/attendance*` (4 routes) | owner, admin | owner, admin, **manager** |
| `/leads` (6 routes) | any authenticated role | owner, admin, manager |
| `/projects` (5 routes) | any authenticated role | owner, admin, manager |
| `/tickets` (7 routes) | any authenticated role | owner, admin, manager |

Frontend visibility was aligned in the same change: the Invoice Generator is hidden for `manager` (`OB-frontend/config/navigation.ts`, `components/TopBar.tsx`, `pages/ProjectDetailAnalytics.tsx`, `pages/InvoiceGenerator.tsx`). The backend still returns 403 on `/invoices` for managers.

## How to change a permission

1. Open the relevant route file in `OB-backend/src/routes/`.
2. Find the `permissionGranted(...)` call on the endpoint you want to change.
3. Add or remove the role string, keeping `protect` first:

   ```js
   router.get(
     "/example",
     protect,
     permissionGranted("owner", "admin", "manager"),
     getExample
   );
   ```

4. If the route currently has **only** `protect`, add `permissionGranted` with the full intended list — omitting it grants access to every authenticated role.
5. **Always scope `router.use(...)` guards with a path prefix.** A bare `router.use(protect, permissionGranted(...))` inside a router mounted at `/api/v1` runs for **every** API request reaching that router, not just the router's own endpoints. Use `router.use("/my-path", protect, permissionGranted(...))` instead. This bug previously made owner/admin guards block `/tools/*`, `/projects/*/tools` and other later-mounted routes.
6. Update this matrix, and check whether the dashboard's `hasPermission()` in `OB-frontend/config/navigation.ts` needs a matching rule.
7. Verify with a token for each affected role: expected **200** for granted roles, **403** for denied roles.
8. Document the change in an implementation report under `reports/`.
