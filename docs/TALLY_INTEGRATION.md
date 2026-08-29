# TallyPrime ERP Integration Guide

This document outlines the end-to-end architecture, sync engine workflows, database design, edge-case resolutions, and module integration strategy for integrating **TarunaERP** (React + Node.js / Express / PostgreSQL) with **TallyPrime**.

---

## 1. What We're Building

The goal is to automatically synchronize business master records (Customers, Vendors, Products, Tax Rules) and transactional documents (Sales Invoices, Purchase Invoices, Receipts, Payments, Credit/Debit Notes) between **TarunaERP** and **TallyPrime** without manual dual-entry.

### The Connectivity Challenge & The Bridge
- **TallyPrime** runs as an on-premise desktop application on the client's local Windows workstation or LAN server, listening exclusively on `http://localhost:9000`.
- **TarunaERP** lives in the cloud. Exposing local port `9000` to the public internet creates severe security vulnerabilities.
- **The Solution:** A lightweight Windows Service/Agent sits locally beside TallyPrime and maintains a secure, outbound persistent connection (WebSocket/WSS) to the TarunaERP cloud integration layer.

---

## 2. System Architecture

```mermaid
flowchart TD
    subgraph Cloud ["Cloud Infrastructure"]
        ERP["TarunaERP Web / App (React + Node.js)"]
        DB[(PostgreSQL Database)]
        CloudLayer["Tally Cloud Integration Service\n(Job Queue, Mapping Engine, Auth, Logs)"]
        
        ERP <--> DB
        ERP <--> CloudLayer
    end

    subgraph ClientEnv ["Customer Local Workstation / LAN"]
        Agent["Tally Agent (Windows EXE / Service)\n(JSON/XML Adapter, Local Queue, Retry, Health Monitor)"]
        Tally["TallyPrime (Desktop)\n(Company Data, Ledgers, Items, Vouchers)"]
        
        Agent -- "Outbound Secure WSS / HTTPS" --> CloudLayer
        Agent -- "Local HTTP / XML on localhost:9000" --> Tally
    end
```

### Architectural Layers
1. **TarunaERP Cloud**: Handles core business logic (Sales, Purchases, Inventory, Finance) and provides user interfaces for integration configuration and monitoring.
2. **Tally Cloud Layer**: Manages sync queues, configurable field mapping, authentication, state tracking, and error logs.
3. **Tally Agent (Windows EXE/Service)**: A standalone agent installed on the customer's machine that initiates outbound connections to the cloud and dispatches requests to TallyPrime locally.
4. **TallyPrime**: The target accounting system processing XML/JSON requests on `localhost:9000`.

> [!NOTE]
> Building the **Tally Agent** as a generic, decoupled connector allows it to support multiple ERP endpoints or systems without rewriting local communication logic.

---

## 3. The Sync Engine Architecture

The **Sync Engine** is the orchestration core inside the ERP integration service.

| Component | Purpose & Responsibility |
| :--- | :--- |
| **Connection Manager** | Tracks heartbeat, uptime, and availability of the local Tally instance. |
| **Company Manager** | Identifies and validates the currently active Tally Company / Business Entity. |
| **Mapping Engine** | Translates ERP data structures and custom attributes into Tally-compatible fields. |
| **Master Sync** | Syncs baseline master data: Customers, Vendors, Products, Ledgers, Units of Measure, and Tax Rules. |
| **Transaction Sync** | Syncs transactional vouchers: Sales & Purchase Invoices, Receipts, Payments, Credit/Debit Notes. |
| **XML / JSON Builder** | Packages ERP data into valid Tally XML/JSON payloads. |
| **XML / JSON Parser** | Parses response packets and status codes returned by Tally. |
| **Sync Queue** | Manages job execution order, prioritization, and FIFO guarantees. |
| **Retry Manager** | Handles exponential backoff and retries when Tally is offline or temporarily locked. |
| **Duplicate Detector** | Deduplicates sync jobs using unique reference hashes/GUIDs to prevent duplicate vouchers. |
| **Sync Logger** | Audits every sync event, request payload, response status, and error stack. |

---

## 4. Database Schema Design

The following tables maintain mapping state, queue processing, and sync traceability:

```mermaid
erDiagram
    tally_connections ||--o{ tally_mappings : maps
    tally_connections ||--o{ tally_sync_jobs : executes
    
    tally_connections {
        uuid id PK
        string tenant_id
        string company_name
        string tally_company_guid
        string host
        int port
        string status
        timestamp last_connected_at
    }

    tally_mappings {
        uuid id PK
        string tenant_id
        string entity_type
        string erp_id
        string tally_id
        string tally_name
        string sync_status
        timestamp last_synced_at
    }

    tally_sync_jobs {
        uuid id PK
        string tenant_id
        string entity_type
        string entity_id
        string operation
        string status
        int attempt_count
        jsonb request_payload
        jsonb response_payload
        text error_message
        timestamp created_at
        timestamp completed_at
    }

    tally_stock_discrepancies {
        uuid id PK
        string tenant_id
        string product_id
        numeric erp_quantity
        numeric tally_quantity
        numeric difference
        timestamp detected_at
        boolean resolved
    }
```

---

## 5. Master & Transaction Mapping

### Configurable Mapping (No Hardcoding)
Admins configure field mappings through an **Integration Builder UI** rather than hardcoding fields.

| ERP Field (Example) | Tally Target Field | Type |
| :--- | :--- | :--- |
| Customer / Vendor Name | `NAME` / `PARTYLEDGERNAME` | Ledger Master |
| GSTIN Number | `PARTYGSTIN` | Ledger Master |
| State | `STATENAME` | Ledger Master |
| Contact Phone | `LEDGERPHONE` | Ledger Master |
| Product Title | `STOCKITEMNAME` | Stock Item |
| SKU / Item Code | `MAILINGNAME` / Part No | Stock Item |
| Unit of Measure | `BASEUNITS` (e.g., NOS, KGS, PCS) | Unit Master |
| Tax Rate / HSN Code | `GSTDETAILS` / `HSNCODE` | Tax Config |
| Invoice Number | `VOUCHERNUMBER` | Sales Voucher |
| Invoice Date | `DATE` | Sales Voucher |

### Customer Sync Flow
```mermaid
sequenceDiagram
    autonumber
    participant ERP as TarunaERP
    participant Map as Mapping Engine
    participant Agent as Windows Tally Agent
    participant Tally as TallyPrime

    ERP->>Map: Send ERP Customer {Name, GSTIN, State, Phone}
    Map->>Map: Convert to Tally Ledger XML/JSON Format
    Map->>Agent: Dispatch Payload via WebSocket
    Agent->>Tally: HTTP POST XML to localhost:9000
    Tally-->>Agent: XML Response (Created / Status)
    Agent-->>Map: Acknowledge Success & GUID
    Map->>ERP: Update `tally_mappings` (erp_id <-> tally_id)
```

---

## 6. Integration Settings & Sync Modes

Accessible under **Settings → Integrations → TallyPrime**:
- **Connection Health & Active Company**: Real-time status indicator (Connected / Disconnected) and company selector.
- **Module Toggles**: Granular ON/OFF switches for:
  - Master Data: Customers, Vendors, Products/Items, Ledgers, Tax Profiles.
  - Transactions: Sales Invoices, Purchase Invoices, Receipts, Payments, Credit/Debit Notes, Stock Adjustments.
- **Sync Modes**:
  1. **Real-time (Queue-driven)**: Sync triggers instantly upon record creation or mutation.
  2. **Manual**: User triggers batch sync on-demand.
  3. **Scheduled**: Cron/timer-based synchronization (e.g., hourly, end-of-day).

---

## 7. Cloud-to-Agent Communication & Real-time Mechanism

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant ERP as TarunaERP Cloud
    participant DB as PostgreSQL
    participant Queue as Sync Queue
    participant Agent as Tally Windows Agent
    participant Tally as TallyPrime (localhost:9000)

    Agent->>ERP: Connect (tenant_id, device_id, agent_id, access_token)
    ERP-->>Agent: WebSocket Connection Established (Persistent WSS)
    
    User->>ERP: Create Sales Invoice #INV-1001
    ERP->>DB: Save Invoice
    ERP->>Queue: Enqueue Sync Job (status: PENDING)
    Queue->>Agent: Push Job over WSS
    Agent->>Agent: Mapping & XML Payload Generation
    Agent->>Tally: POST http://localhost:9000 (XML)
    Tally-->>Agent: Return XML Response (Voucher Created)
    Agent->>Queue: Report SUCCESS + Tally Voucher ID
    Queue->>DB: Update `tally_sync_jobs` & `tally_mappings`
```

> [!TIP]
> **Why this feels real-time without polling:** The Windows Agent keeps an active outbound WebSocket connection open. When an invoice is saved, the job is pushed immediately down the socket, executed locally against `localhost:9000`, and confirmed in under 1–2 seconds.

---

## 8. Reverse Direction: Tally → ERP

For instances where entries or adjustments are made directly in TallyPrime:
1. **TDL Outbound Webhooks / HTTP Requests**: TDL triggers an outbound HTTP POST to the local Agent / Cloud API on voucher events.
2. **Periodic Delta Pull**: The Agent queries Tally for vouchers created/updated since `last_synced_at` using TDL/XML collection queries and pushes updates to TarunaERP.

> [!IMPORTANT]
> **Implementation Priority**: Complete and stabilize `ERP → Tally` synchronization before enabling two-way `Tally → ERP` sync.

---

## 9. Dependency Resolution & Edge Cases

### Edge Case 1: Invoicing a Customer Not Yet in Tally
**Problem**: Tally strictly requires ledgers to exist before vouchers can reference them.
**Solution (Self-Healing Pre-Flight Check)**:

```mermaid
flowchart TD
    Start["Invoice Sync Job Triggered"] --> CheckCust{"Customer mapped in tally_mappings?"}
    
    CheckCust -- No --> SyncCust["Trigger Customer Sync Job"]
    SyncCust --> WaitCust["Wait for SUCCESS & Store Tally Ledger ID"]
    WaitCust --> CheckItems
    
    CheckCust -- Yes --> CheckItems{"All Line Item Products Mapped?"}
    
    CheckItems -- No --> SyncProd["Trigger Product Dependency Chain"]
    SyncProd --> WaitProd["Wait for SUCCESS"]
    WaitProd --> BuildInvoice
    
    CheckItems -- Yes --> BuildInvoice["Build Invoice Payload (XML/JSON)"]
    BuildInvoice --> SendTally["Send to TallyPrime (localhost:9000)"]
    SendTally --> Complete["Mark Sync Job SUCCESS"]
```

---

### Edge Case 2: Multi-Level Product Dependencies

Creating a Stock Item in Tally requires intermediate masters to be created in strict order:

```mermaid
flowchart LR
    UOM["1. Unit of Measure (UOM)\n(e.g., NOS, KGS)"] --> Group["2. Stock Group\n(e.g., Finished Goods)"]
    Group --> Tax["3. GST / HSN Tax Config"]
    Tax --> Item["4. Stock Item Creation"]
    Item --> Invoice["5. Invoice Voucher Sync"]
```

---

### Edge Case 3: Inventory Discrepancies & Stock Reconciliation

Because manual adjustments or direct entries can happen in Tally:
1. **Source of Truth**: Treat Tally as the financial and stock-on-hand source of truth.
2. **Scheduled Reconciliation**: A background worker compares stock levels periodically and populates `tally_stock_discrepancies`.
3. **Sync Health Dashboard**: Admins can inspect differences, drill down to root causes, and trigger **Force Sync / Resolve**.

---

## 10. Recommended 6-Phase Implementation Roadmap

```mermaid
gantt
    title TallyPrime Integration Build Order
    dateFormat  X
    axisFormat Phase %v
    
    section Phase 1 : Core Connectivity
    Tally Connection & Active Company Detection :active, p1, 0, 1
    XML/JSON Request & Response Test :p1b, 0, 1
    
    section Phase 2 : Master Data Sync
    Customers, Vendors, Ledgers Sync :p2, 1, 2
    UOM, Stock Groups, Stock Items, Taxes :p2b, 1, 2
    
    section Phase 3 : Transactions Sync
    Sales Invoices & Credit Notes :p3, 2, 3
    Purchase Invoices, Payments, Receipts :p3b, 2, 3
    
    section Phase 4 : Sync Engine Infrastructure
    Queue, Retry Logic, Deduplication :p4, 3, 4
    Logging, Error Handlers, Pre-flight Checks :p4b, 3, 4
    
    section Phase 5 : Production Windows Agent
    Windows Service Packaging, WSS Auth, Auto-start :p5, 4, 5
    
    section Phase 6 : Customization & Builder UI
    Dynamic Rule Builder & Configurable Field Mapping :p6, 5, 6
```

### Phase Details:
1. **Phase 1 — Tally Connection**: Verify connectivity, detect active company name/GUID, send test XML payload using Tally API Explorer.
2. **Phase 2 — Masters Sync**: Synchronize Ledgers (Customers, Vendors), Stock Items, Groups, UOM, and GST profiles.
3. **Phase 3 — Transactions Sync**: Synchronize Sales Vouchers, Purchase Vouchers, Receipts, Payments, and Journal entries.
4. **Phase 4 — Sync Engine Infrastructure**: Implement queueing, exponential retry, duplicate prevention, pre-flight dependency resolution, and audit logs.
5. **Phase 5 — Real-Time Agent Service**: Package the Windows agent into a resilient background service with encrypted token authentication and auto-reconnect.
6. **Phase 6 — Customization & Integration Builder**: Deliver a user-friendly UI for field mapping rules, custom workflows, and discrepancy reconciliation.

---

## 11. Immediate Next Step (Phase 1 Checklist)

- [ ] Create a minimal Windows-compatible Node.js / Go / C# executable agent.
- [ ] Connect to local TallyPrime instance running on `http://localhost:9000`.
- [ ] Query and display the currently loaded company name (`<ENVELOPE>...<SVCURRENTCOMPANY>...</ENVELOPE>`).
- [ ] Dispatch a sample Ledger creation XML request and verify the response in Tally.
