/**
 * OpenFreeMap styles compare numeric feature props (ref_length, rank) without
 * a typeof guard. Missing values are null and MapLibre logs
 * "Expected value to be of type number, but found null instead" on load.
 */

import type { FilterSpecification, StyleSpecification } from "maplibre-gl";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const NUMERIC_ORDER = new Set([">", ">=", "<", "<="]);

function asJsonArray(value: Json): Json[] | null {
  return Array.isArray(value) ? value : null;
}

function isGetExpr(value: Json): value is [string, string] {
  const arr = asJsonArray(value);
  return Boolean(arr && arr.length >= 2 && arr[0] === "get" && typeof arr[1] === "string");
}

function typeofNumberGuard(property: string): Json {
  return ["==", ["typeof", ["get", property]], "number"];
}

function isTypeofNumberGuard(value: Json, property: string): boolean {
  const arr = asJsonArray(value);
  if (!arr || arr.length !== 3 || arr[0] !== "==" || arr[2] !== "number") return false;
  const mid = asJsonArray(arr[1]);
  if (!mid || mid[0] !== "typeof") return false;
  return isGetExpr(mid[1] as Json) && (mid[1] as [string, string])[1] === property;
}

function numericGetProperty(expr: Json): string | null {
  const arr = asJsonArray(expr);
  if (!arr || arr.length < 3 || typeof arr[0] !== "string") return null;
  if (!NUMERIC_ORDER.has(arr[0])) return null;
  if (isGetExpr(arr[1] as Json)) return (arr[1] as [string, string])[1];
  if (isGetExpr(arr[2] as Json)) return (arr[2] as [string, string])[1];
  return null;
}

function guardedPropsInAll(parts: Json[]): Set<string> {
  const props = new Set<string>();
  for (const part of parts) {
    const arr = asJsonArray(part);
    if (!arr || arr[0] !== "==" || arr[2] !== "number") continue;
    const mid = asJsonArray(arr[1]);
    if (!mid || mid[0] !== "typeof" || !isGetExpr(mid[1] as Json)) continue;
    props.add((mid[1] as [string, string])[1]);
  }
  return props;
}

function rewriteFilter(filter: Json): Json {
  const arr = asJsonArray(filter);
  if (!arr || arr.length === 0) return filter;
  const op = arr[0];

  if (op === "all") {
    const parts = arr.slice(1).map((part) => {
      const nested = asJsonArray(part);
      if (nested && (nested[0] === "all" || nested[0] === "any")) return rewriteFilter(part);
      return part;
    });
    const already = guardedPropsInAll(parts);
    const next: Json[] = ["all"];
    for (const part of parts) {
      const property = numericGetProperty(part);
      if (property && !already.has(property)) {
        next.push(typeofNumberGuard(property));
        already.add(property);
      }
      next.push(part);
    }
    return next;
  }

  if (op === "any") {
    return ["any", ...arr.slice(1).map((part) => rewriteFilter(part))];
  }

  const property = numericGetProperty(filter);
  if (property) return ["all", typeofNumberGuard(property), filter];

  return filter;
}

/** Return a style whose filters do not compare null feature props as numbers. */
export function guardNullableStyleProps(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((layer) => {
      if (!("filter" in layer) || layer.filter == null) return layer;
      return {
        ...layer,
        filter: rewriteFilter(layer.filter as Json) as FilterSpecification,
      };
    }),
  };
}

export function filterHasNumberGuard(filter: Json, property: string): boolean {
  const arr = asJsonArray(filter);
  if (!arr) return false;
  if (isTypeofNumberGuard(filter, property)) return true;
  if (arr[0] === "all") {
    return arr.slice(1).some((part) => filterHasNumberGuard(part, property));
  }
  return false;
}
