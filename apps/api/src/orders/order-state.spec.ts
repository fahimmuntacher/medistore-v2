import { describe, expect, it } from "vitest";
import {
  adminCanCancel,
  canMoveItem,
  canMoveOrder,
  customerCanCancel,
  rollUpStatus,
} from "./order-state";

describe("item transitions", () => {
  it("moves forward one step at a time and cancels only before shipping", () => {
    expect(canMoveItem("pending", "processing")).toBe(true);
    expect(canMoveItem("pending", "shipped")).toBe(false);
    expect(canMoveItem("processing", "cancelled")).toBe(true);
    expect(canMoveItem("shipped", "cancelled")).toBe(false);
    expect(canMoveItem("delivered", "processing")).toBe(false);
  });
});

describe("rollUpStatus", () => {
  it("stays placed until a seller starts", () => {
    expect(rollUpStatus("placed", ["pending", "pending"])).toBe("placed");
  });

  it("is processing while any item is in progress", () => {
    expect(rollUpStatus("placed", ["processing", "pending"])).toBe("processing");
    expect(rollUpStatus("processing", ["shipped", "pending"])).toBe("processing");
  });

  it("ships and delivers once every remaining item has", () => {
    expect(rollUpStatus("processing", ["shipped", "delivered"])).toBe("shipped");
    expect(rollUpStatus("shipped", ["delivered", "delivered"])).toBe("delivered");
  });

  it("ignores cancelled items, and cancels when nothing is left", () => {
    expect(rollUpStatus("processing", ["delivered", "cancelled"])).toBe("delivered");
    expect(rollUpStatus("placed", ["cancelled", "cancelled"])).toBe("cancelled");
  });

  it("only produces allowed order transitions for normal progress", () => {
    expect(canMoveOrder("placed", rollUpStatus("placed", ["processing"]))).toBe(true);
    expect(canMoveOrder("shipped", "cancelled")).toBe(false);
    expect(canMoveOrder("refunded", "placed")).toBe(false);
  });
});

describe("cancelling", () => {
  it("lets customers cancel only before any seller starts", () => {
    expect(customerCanCancel("placed", ["pending", "cancelled"])).toBe(true);
    expect(customerCanCancel("processing", ["processing", "pending"])).toBe(false);
    expect(customerCanCancel("delivered", ["delivered"])).toBe(false);
  });

  it("lets admins cancel until something ships", () => {
    expect(adminCanCancel("processing", ["processing", "pending"])).toBe(true);
    expect(adminCanCancel("processing", ["shipped", "pending"])).toBe(false);
    expect(adminCanCancel("cancelled", ["cancelled"])).toBe(false);
  });
});
