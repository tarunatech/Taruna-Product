# Menu & Navigation Registry Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform Frontend & Shell UI

---

## 1. Problem Statement & Principles

In the initial boilerplate, the sidebar navigation (`Sidebar.tsx`) had hardcoded navigation links. In a multi-developer, modular Business OS:
- **No Module Developer should ever have to modify `Sidebar.tsx` to add their module to the UI.**
- **Inactive modules must NOT appear in the menu.**
- **Users who lack view permissions for a module must NOT see that module in their sidebar.**

### The Solution:
The Platform provides a **Menu & Navigation Registry**. Modules contribute menu descriptors through their `manifest.json` or code registration hooks. The Platform Shell aggregates, permission-filters, and renders the dynamic sidebar automatically.

```
+-------------------------------------------------------------+
|                     Module Manifests                        |
|  (Sales: /sales, CRM: /crm, Inventory: /inventory, HR: /hr)  |
+-------------------------------------------------------------+
                              │
                              ▼ Aggregated at Boot
+-------------------------------------------------------------+
|                  PLATFORM MENU REGISTRY                     |
|           (Sorted by Order -> Tree Hierarchy Built)         |
+-------------------------------------------------------------+
                              │
                              ▼ Evaluated against Active User
+-------------------------------------------------------------+
|                 PERMISSION & LICENSE FILTER                 |
|      (Removes nodes user lacks permission to view)          |
+-------------------------------------------------------------+
                              │
                              ▼ Rendered in React Shell
+-------------------------------------------------------------+
|                     DYNAMIC SIDEBAR / UI                    |
+-------------------------------------------------------------+
```

---

## 2. Navigation Item Schema Contract

```typescript
export interface NavigationItem {
  /** Unique ID for the navigation entry */
  id: string;

  /** Module owning this menu item */
  module: string;

  /** Human-readable label displayed in UI */
  label: string;

  /** Target route path (e.g. "/sales/orders") */
  path: string;

  /** Icon identifier (Lucide icon key or emoji) */
  icon: string;

  /** Required permission key to view this menu item */
  permission?: string;

  /** Sort order index (lower numbers render higher in the list) */
  order: number;

  /** Section grouping (e.g. "Operations", "Finance", "Administration") */
  section?: 'OPERATIONS' | 'FINANCE' | 'PEOPLE' | 'SYSTEM';

  /** Sub-navigation child links */
  children?: Array<{
    id: string;
    label: string;
    path: string;
    permission?: string;
    badge?: string; // Optional dynamic indicator
  }>;
}
```

---

## 3. Manifest Declaration Example

Modules declare their menu items declaratively in their `manifest.json`:

```json
{
  "navigation": [
    {
      "id": "inventory-root",
      "label": "Inventory",
      "path": "/inventory",
      "icon": "package",
      "permission": "inventory.stock.view",
      "order": 30,
      "section": "OPERATIONS",
      "children": [
        {
          "id": "inventory-products",
          "label": "Products & SKUs",
          "path": "/inventory/products",
          "permission": "inventory.stock.view"
        },
        {
          "id": "inventory-transfers",
          "label": "Stock Transfers",
          "path": "/inventory/transfers",
          "permission": "inventory.stock.transfer"
        },
        {
          "id": "inventory-adjustments",
          "label": "Stock Adjustments",
          "path": "/inventory/adjustments",
          "permission": "inventory.stock.adjust"
        }
      ]
    }
  ]
}
```

---

## 4. Programmatic Menu Registration (for Dynamic Plugins)

For dynamically loaded plugins or runtime-registered extensions:

```typescript
import { NavigationRegistry } from '@/app/registry/navigationRegistry';

NavigationRegistry.register({
  id: 'custom-pos',
  module: 'pos-plugin',
  label: 'Point of Sale',
  path: '/pos',
  icon: 'credit-card',
  permission: 'pos.register.view',
  order: 15,
  section: 'OPERATIONS',
});
```

---

## 5. Frontend Shell Rendering Contract

The React App Shell computes visible items using a hook:

```tsx
export const Sidebar = () => {
  const { menuItems } = useDynamicNavigation();

  return (
    <aside className="sidebar">
      {menuItems.map((item) => (
        <NavItem key={item.id} item={item} />
      ))}
    </aside>
  );
};
```
Where `useDynamicNavigation()`:
1. Retrieves registered items from all active modules.
2. Filters out items where `item.permission` is present AND `user.permissions.includes(item.permission)` is false.
3. Groups items into designated visual sections (`OPERATIONS`, `FINANCE`, `PEOPLE`, `SYSTEM`).
4. Sorts by `order` ascending.
