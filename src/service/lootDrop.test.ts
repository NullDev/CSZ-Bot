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
    for (const date of ["2026-12-27", "2026-12-31", "2027-01-01"]) {
        void test(`${date} is silvester`, () => {
            expect(getSeasonKey(Temporal.PlainDate.from(date))).toBe("silvester");
        });
    }
    for (const date of ["2026-11-30", "2027-01-02", "2026-07-15", "2026-01-31"]) {
        void test(`${date} is no season`, () => {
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

    for (const season of ["christmas", "silvester"] as const) {
        void test(`${season} loot makes up a large share of drops during ${season}`, () => {
            const weights = lootTemplates.map(t => getEffectiveWeight(t, undefined, season));
            const total = weights.reduce((a, b) => a + b, 0);
            const seasonal = lootTemplates
                .filter(t => t.seasonalWeight?.[season] !== undefined)
                .reduce((sum, t) => sum + getEffectiveWeight(t, undefined, season), 0);
            expect(seasonal / total).toBeGreaterThan(0.5);
        });
    }

    void test("silvester loot is not droppable during christmas and vice versa", () => {
        const raketen = lootTemplateMap[LootKind.RAKETEN];
        expect(getEffectiveWeight(raketen, undefined, "christmas")).toBe(0);
        expect(getEffectiveWeight(raketen, undefined, "silvester")).toBeGreaterThan(0);
        expect(getEffectiveWeight(mandarine, undefined, "silvester")).toBe(0);
    });
});
