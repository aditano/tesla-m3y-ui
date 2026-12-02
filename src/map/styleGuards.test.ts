import { describe, expect, it } from "vitest";
import { filterHasNumberGuard, guardNullableStyleProps } from "./styleGuards";

describe("guardNullableStyleProps", () => {
  it("wraps bare numeric get compares with a typeof number guard", () => {
    const style = {
      layers: [
        {
          id: "highway-shield-non-us",
          filter: ["all", ["<=", ["get", "ref_length"], 6], ["==", ["get", "class"], "motorway"]],
        },
      ],
    };
    const next = guardNullableStyleProps(style);
    expect(next.layers[0].filter).toEqual([
      "all",
      ["==", ["typeof", ["get", "ref_length"]], "number"],
      ["<=", ["get", "ref_length"], 6],
      ["==", ["get", "class"], "motorway"],
    ]);
    expect(filterHasNumberGuard(next.layers[0].filter, "ref_length")).toBe(true);
  });

  it("leaves filters that already guard typeof number alone", () => {
    const filter = [
      "all",
      ["==", ["typeof", ["get", "admin_level"]], "number"],
      [">=", ["get", "admin_level"], 3],
    ];
    const style = { layers: [{ id: "boundary_3", filter }] };
    expect(guardNullableStyleProps(style).layers[0].filter).toEqual(filter);
  });
});
