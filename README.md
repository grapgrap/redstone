# Redstone

A runtime expression library with a JSON-serializable AST and evaluator, designed for cross-platform portability.

[English](README.md) [한국어](README.ko.md)

> **Status: Proof of Concept** — Currently in the design phase (shape). Core concepts and key decisions are being shaped; implementation has not yet begun.

## Why

Automation workflow builders need an expression engine that can be assembled in a browser UI and evaluated on a server. Existing solutions each fall short in at least one critical dimension:

- **JsonLogic** — No formal spec, no type system beyond JSON primitives, no static validation
- **CEL** — Protobuf-based AST (not JSON), immature JS/TS implementations, text-grammar-centric
- **FEEL** — Text-based (no JSON-serializable AST), JS implementations immature
- **GraalJS** — JS engine overhead at enterprise scale, security sandboxing complexity
- **GoRules ZEN** — No async expression support, workflow-centric AST adds structural overhead

Redstone builds its own expression engine to satisfy all of these together: a JSON-serializable AST, a rich type system (with native date, time, and currency), static validation, async-transparent evaluation, and cross-platform portability (TypeScript + Kotlin).

## Concepts

Redstone's design is structured around 9 concepts.

### Core

**AST** — A JSON-serializable expression tree. The central contract that all platforms share. Expressions are exchanged as JSON; text grammars and builders are separate frontends that produce AST.

**Validator** — A static analyzer that checks AST correctness before execution. Without a schema, it performs structural validation; with a schema, it additionally performs full type inference and type checking.

**Evaluator** — The execution engine that evaluates an AST against a context to produce a result value. Uses the Result model for error reporting, carrying root cause with category, location, and context.

### Data

**Type System** — 8 primitive literal types (`string`, `number`, `boolean`, `null`, `datetime`, `date`, `time`, `currency`) and 2 container expression types (`array`, `object`). Date and time carry IANA timezone names; currency carries an ISO currency code. Values are self-sufficient for all operations of their type.

**Context** — The single-object data environment against which expressions are evaluated. Identifier nodes resolve names through the scope chain (lambda scopes → root context), returning null for unresolved names.

**Schema** — A structural declaration describing the shape of context data. Uses Redstone's own format (not JSON Schema) to natively express first-class types. Loosely coupled with the type registry — a schema remains valid even if the referenced type definitions are not yet registered.

### Expressions

**Operator** — Operation symbols that exist as distinct AST nodes: property access (`.`), array index (`[]`), arithmetic (`+`, `-`, `*`, `/`, `%`), comparison (`==`, `!=`, `>`, `>=`, `<`, `<=`), and logical (`and`, `or`, `not`). Grouped by traits; includes syntax sugar operators (e.g., `in`, `between`).

**Function** — Named operations invoked through a registry pattern. The registry is a shared dependency injected into both validator and evaluator. Functions can introduce scopes via lambda arguments for deferred evaluation.

**Trait** — Behavioral contracts connecting types to operators and type conversions. Parameterized by the right-hand type (Rhs), with Self as the default. Traits declare return types, enabling full type inference in the validator.

## Relationships

```
                          ast
                           │
                   ┌───────┴───────┐
                   ▼               ▼
               validator       evaluator ◀──inject── context
              (diagnostic)    (Result)
                   │         ┌───┬─┴──────┐
              ┌────┤         ▼   │        ▼
              │    │     operator │     function
              │    │         │   │        │
              │    │      trait ◀─┘     registry ◀── shared dependency
              │    │         │            │
              │    │     type-system       │
              │    │                       │
              │    └──────── inject ───────┘
              │
              └──────── validate ──▶ operator

schema: context ──describes──▶ schema ──inject──▶ validator
        schema ──references (loose coupling)──▶ type-system
        trait: declares return type
        validator ──type inference──▶ trait (return type lookup)
```

## Key Design Decisions

The full list of 28 decisions (27 active, 1 deprecated) is in [`.loom/decisions/`](.loom/decisions/). Highlights:

- **AST-centric** — AST is the central contract; text parsers are a follow-up concern
- **Native date/time/currency** — First-class value types with timezone and currency code, not string parsing
- **Explicit coercion only** — No implicit type coercion; conversions via explicit function calls (`toNumber`, etc.)
- **Trait-based polymorphism** — Type-operator relationships and type conversions defined through traits
- **Two-phase error handling** — Validation produces diagnostics; evaluation produces Results
- **Strict core** — Type safety is non-negotiable in the core; accessibility is the periphery's job (UI, input assistants, AI)

## Design System

This project's design artifacts are managed by [loom](https://github.com/grapgrap/loom).
