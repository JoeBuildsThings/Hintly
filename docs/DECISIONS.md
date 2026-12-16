# Hintly architecture decisions

This log records material decisions. Add new entries rather than silently changing existing decisions. If a decision is superseded, mark it as superseded and link to the replacement.

## ADR-001: Build a general-purpose anonymous messaging product

**Status:** Accepted

**Decision:** Hintly is available to anyone and is not institution-, faculty-, or campus-specific.

**Reason:** The product brief is a general-purpose messaging service. The original faculty context explains why the project was requested, not who the product serves.

## ADR-002: Recipients authenticate; senders do not

**Status:** Accepted

**Decision:** People who receive and manage messages create accounts. Anyone with a recipient's public link can send without registering.

**Reason:** This is the central product interaction and should remain simple for senders while keeping inbox access private.

## ADR-003: Use a Next.js modular monolith

**Status:** Accepted for MVP

**Decision:** Use Next.js App Router, TypeScript, and server-side route/service boundaries in one deployable application. Do not create a separate backend service or microservices for the MVP.

**Reason:** This keeps operational complexity low while providing clear boundaries for public submission, authentication, inbox, and moderation features.

## ADR-004: Use Supabase Auth and PostgreSQL

**Status:** Accepted for MVP

**Decision:** Use Supabase Auth for recipient authentication and PostgreSQL for application data. Enforce data ownership with RLS.

**Reason:** Managed authentication and relational data fit the product's ownership and privacy requirements.

## ADR-005: Use cookie-based Supabase SSR integration

**Status:** Accepted, implementation must follow installed framework version

**Decision:** Use `@supabase/ssr` for Next.js cookie-based sessions and follow current official Supabase guidance. Next.js 16 uses `proxy.ts`; earlier supported versions use `middleware.ts`.

**Reason:** Session refresh and server-side identity verification must work correctly across server-rendered routes.

## ADR-006: Add shared rate limiting for public submission

**Status:** Accepted for pre-launch implementation

**Decision:** Use Upstash Redis or an equivalent shared rate limiter for public submission endpoints. Do not rely on in-memory per-instance counters in a serverless deployment.

**Reason:** Public endpoints need abuse controls that work across concurrent server instances.

## ADR-007: Do not promise absolute anonymity

**Status:** Accepted

**Decision:** Recipient interfaces do not expose sender identity. Product copy must not claim that the service is untraceable or that no technical metadata is processed.

**Reason:** Operational security and abuse prevention may require limited technical metadata. Privacy promises must match actual system behaviour.
