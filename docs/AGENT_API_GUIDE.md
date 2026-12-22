# Axoz Customer Service Hub — Agent API & Operator Guide

## Architecture Summary

The **Agent API Key** is the **single, exclusive gateway** for built-in and external Axoz agents to access Customer Service data under `/api/v1/*`.

- Keys are stored **only as SHA-256 hashes** (plaintext token is displayed once at creation).
- Every key carries explicit **permission scopes** (`AgentScope[]`) that human operators can **expand, shrink, pause, or revoke** at any time from **Axoz → Agent Keys**.
- **Strict Security Rule:** Agents are **programmatically blocked (`403 Forbidden`)** from calling any `/api/v1/agent-keys*` endpoint. Agents can **never** create, list, edit, pause, or delete API keys.

## SaaS Base URL

Always use your active Axoz SaaS workspace URL (for example `https://your-workspace.axoz.app`).  
Authenticate every request using either header:

- `Authorization: Bearer <AGENT_API_KEY>`
- `X-API-Key: <AGENT_API_KEY>`

## Permission Matrix (Scopes)

| Scope | Capabilities | Default on New Key |
| --- | --- | --- |
| `customers:read` | List customers, fetch customer details, fetch unified customer profile | Enabled |
| `customers:write` | Create customers, update identity/tags/channels/consents | Enabled |
| `customers:delete` | Permanently delete customers and linked conversations | **Locked (Off)** |
| `addresses:write` | Add or delete customer addresses | Enabled |
| `notes:write` | Add or delete internal notes | Enabled |
| `orders:read` | Browse all orders or customer-specific orders | Enabled |
| `orders:write` | Create, update status/tracking, or delete orders | Enabled |
| `conversations:read` | List conversations and inspect full message threads | Enabled |
| `conversations:write` | Create conversations, post replies/notes, update status/priority | Enabled |
| `channels:read` | Read imported Axoz Marketplace channel metadata (never secrets) | Enabled |

> Environment-provided keys (`AXOZ_AGENT_API_KEYS`) default to **read-only** scopes unless `AXOZ_AGENT_API_SCOPES` is explicitly configured.

## Endpoint Reference

| Method | Endpoint | Required Scope |
| --- | --- | --- |
| `GET` | `/api/v1/workspace` | `customers:read` (filters sections by granted scopes) |
| `GET` | `/api/v1/customers` | `customers:read` |
| `GET` | `/api/v1/customers/:id` | `customers:read` |
| `GET` | `/api/v1/customers/:id/profile` | `customers:read` (full unified profile + metrics + conversations) |
| `POST` | `/api/v1/customers` | `customers:write` |
| `PATCH` | `/api/v1/customers/:id` | `customers:write` |
| `DELETE` | `/api/v1/customers/:id` | `customers:delete` |
| `POST / DELETE` | `/api/v1/customers/:id/addresses` | `addresses:write` |
| `POST / DELETE` | `/api/v1/customers/:id/notes` | `notes:write` |
| `GET` | `/api/v1/orders` | `orders:read` |
| `GET` | `/api/v1/customers/:id/orders` | `orders:read` |
| `POST / PATCH / DELETE` | `/api/v1/customers/:id/orders/:orderId?` | `orders:write` |
| `GET` | `/api/v1/conversations` | `conversations:read` |
| `GET` | `/api/v1/conversations/:id` | `conversations:read` |
| `POST` | `/api/v1/conversations` | `conversations:write` |
| `PATCH` | `/api/v1/conversations/:id` | `conversations:write` |
| `POST` | `/api/v1/conversations/:id/messages` | `conversations:write` |
| `DELETE` | `/api/v1/conversations/:id` | `conversations:write` |
| `GET` | `/api/v1/channels` | `channels:read` |
| `*` | `/api/v1/agent-keys*` | **Forbidden (`403`) — human operators only** |

## Instructions for Built-in Axoz Agents (Arabic & English)

When an agent receives `401 Unauthorized` (missing/paused/invalid key) or `403 Forbidden` (missing scope):

- **AR:** أخبر المستخدم بوضوح أنك تحتاج إلى مفتاح أو صلاحية محددة (اذكر اسم الصلاحية مثل `orders:write`)، وأرشده للذهاب إلى **Axoz → مفاتيح الوكلاء** لإنشاء مفتاح جديد أو تعديل صلاحيات المفتاح الحالي، ثم تفعيل أو حذف المفتاح حسب رغبته. لا تحاول أبداً إنشاء أو تعديل أو حذف المفاتيح بنفسك.
- **EN:** Clearly inform the user which permission scope is missing (e.g. `orders:write`). Direct them to **Axoz → Agent Keys** to issue a new key, edit scopes on the existing key, pause it, or revoke it. Never attempt to create, modify, or revoke keys yourself.
