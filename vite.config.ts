import { defineConfig } from "vite-plus";
export default defineConfig({
    fmt: {
        ignorePatterns: ["*.md"],
        arrowParens: "avoid",
    },
    staged: {
        "*.{js,ts,json}": ["vp fmt", "vp lint --type-aware --fix"],
    },
    lint: {
        rules: {
            "typescript/restrict-template-expressions": "off",
        },
    },
});
