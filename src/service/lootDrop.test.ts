import { describe, test } from "node:test";

import { expect } from "expect";

import { getEffectiveWeight, getSeasonKey } from "./lootDrop.ts";
import { LootKind, lootTemplateMap, lootTemplates } from "./lootData.ts";

void describe("getSeasonKey", () => {
    for (const date of ["2026-12-01", "2026-12-17", "2026-12-24", "2026-12-26"]) {
        void test(`${date} is christmas`, () => {
            expect(getSeasonKey(Temporal.PlainDate.from(date))).toBe("christmas");
        });
    }
    for (const date of ["2026-11-30", "2026-12-27", "2026-12-31", "2027-01-01", "2026-07-15"]) {
        void test(`${date} is not christmas`, () => {
            expect(getSeasonKey(Temporal.PlainDate.from(date))).toBeUndefined();
        });
    }
});

void describe("getEffectiveWeight", () => {
    const mandarine = lootTemplateMap[LootKind.MANDARINE];
    const dueruem = lootTemplateMap[LootKind.DUERUEM];

    void test("christmas-only loot is not droppable outside of christmas", () => {
        expect(getEffectiveWeight(mandarine, undefined, undefined)).toBe(0);
        expect(getEffectiveWeight(mandarine, "evening", undefined)).toBe(0);
    });

    void test("christmas loot is droppable during christmas", () => {
        expect(getEffectiveWeight(mandarine, undefined, "christmas")).toBeGreaterThan(0);
        expect(getEffectiveWeight(mandarine, "morning", "christmas")).toBeGreaterThan(0);
    });

    void test("time based weight still applies to non-seasonal loot", () => {
        expect(getEffectiveWeight(dueruem, "evening", "christmas")).toBe(10);
        expect(getEffectiveWeight(dueruem, undefined, "christmas")).toBe(5);
    });

    void test("christmas loot makes up a large share of drops during christmas", () => {
        const weights = lootTemplates.map(t => getEffectiveWeight(t, undefined, "christmas"));
        const total = weights.reduce((a, b) => a + b, 0);
        const christmas = lootTemplates
            .filter(t => t.seasonalWeight?.christmas !== undefined)
            .reduce((sum, t) => sum + getEffectiveWeight(t, undefined, "christmas"), 0);
        expect(christmas / total).toBeGreaterThan(0.5);
    });
});
