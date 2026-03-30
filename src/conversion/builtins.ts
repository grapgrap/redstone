import type { Value, DatetimeValue, DateValue, TimeValue } from "../type-system/model.js";
import type { ConversionRegistry, ConversionDefinition } from "./model.js";

// ---- helpers ----

function asDatetime(v: Value): DatetimeValue {
  if (v.type !== "datetime") {
    throw new Error(`Expected datetime, got ${v.type}`);
  }
  return v;
}

// ---- builtin definitions ----

function toDateDefinition(): ConversionDefinition {
  return {
    declaration: {
      name: "toDate",
      source: "datetime",
      returnType: "date",
    },
    implementation: {
      execute(source: Value): Value {
        const dt = asDatetime(source);
        // ISO 8601 UTC string e.g. "2024-01-15T10:30:00Z"
        const datePart = dt.value.slice(0, 10);

        return {
          type: "date",
          value: { date: datePart, timezone: "UTC" },
        } satisfies DateValue;
      },
    },
  };
}

function toTimeDefinition(): ConversionDefinition {
  return {
    declaration: {
      name: "toTime",
      source: "datetime",
      returnType: "time",
    },
    implementation: {
      execute(source: Value): Value {
        const dt = asDatetime(source);
        // ISO 8601 UTC string e.g. "2024-01-15T10:30:00Z"
        // Extract HH:MM:SS between 'T' and 'Z' (or end)
        const tIndex = dt.value.indexOf("T");
        const raw = dt.value.slice(tIndex + 1).replace("Z", "");
        // Ensure HH:MM:SS format (pad if only HH:MM)
        const timePart = raw.split(":").length === 2 ? `${raw}:00` : raw;

        return {
          type: "time",
          value: { time: timePart, timezone: "UTC" },
        } satisfies TimeValue;
      },
    },
  };
}

// ---- registration ----

export function registerBuiltinConversions(registry: ConversionRegistry): void {
  registry.register(toDateDefinition());
  registry.register(toTimeDefinition());
}
