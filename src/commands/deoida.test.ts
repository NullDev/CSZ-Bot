import { describe, test } from "node:test";

import { expect } from "expect";

import type { AustrianTranslation } from "#/storage/db/model.ts";

import { deOida } from "./deoida.ts";

let nextId = 1;

function translation(austrian: string, german: string): AustrianTranslation {
    return {
        id: nextId++,
        addedByUserId: "1",
        austrian,
        german,
        description: null,
        createdAt: "",
        updatedAt: "",
    };
}

void describe("deOida", () => {
    void test("prefers the longest translation", () => {
        const translations = [
            translation("bursch", "junge"),
            translation("der fesche bursch", "holzi"),
        ];

        expect(deOida("Oida der fesche bursch han recht", translations)).toBe(
            "Oida holzi han recht",
        );
    });

    void test("treats regex syntax in translations literally", () => {
        const translations = [
            translation("(a+)+$", "regex"),
            translation("C++", "cpp"),
            translation("a(b", "group"),
        ];

        expect(deOida("Test (a+)+$ C++ a(b", translations)).toBe("Test regex cpp group");
    });

    void test("does not backtrack catastrophically on regex-like translations", () => {
        const translations = [translation("(a+)+$", "regex")];
        const value = `${"a".repeat(30)}!`;

        const start = performance.now();
        expect(deOida(value, translations)).toBe(value);
        expect(performance.now() - start).toBeLessThan(500);
    });

    void test("matches Unicode words and respects word boundaries", () => {
        const translations = [translation("Über", "over")];

        expect(deOida("Überall über ÜBER", translations)).toBe("Überall over over");
    });

    void test("preserves surrounding whitespace and punctuation", () => {
        const translations = [translation("oida", "Servus")];

        expect(deOida("  Oida!\n\tOida?", translations)).toBe("  Servus!\n\tServus?");
    });

    void test("allows different whitespace inside multi-word translations", () => {
        const translations = [translation("der fesche bursch", "holzi")];

        expect(deOida("der   FESCHE\tbursch", translations)).toBe("holzi");
    });

    void test("does not cascade replacements", () => {
        const translations = [translation("a", "b"), translation("b", "c")];

        expect(deOida("a b", translations)).toBe("b c");
    });

    void test("treats replacement text literally", () => {
        const translations = [translation("foo", "$&")];

        expect(deOida("foo", translations)).toBe("$&");
    });

    void test("returns the input unchanged when no translations exist", () => {
        expect(deOida("Oida", [])).toBe("Oida");
    });
});
