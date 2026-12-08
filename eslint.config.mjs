import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Allow intentionally unused values/args when prefixed with an underscore.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      // Always use `import type` for type-only imports (keeps server/client bundles clean).
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  },
  {
    // CLI scripts, the seed runner and tests legitimately print to the console.
    files: ["prisma/seed.ts", "prisma/seed-demo.ts", "scripts/**", "**/*.test.ts"],
    rules: { "no-console": "off" },
  },
  {
    // The E2E harness reads arbitrary JSON responses; `any` is the honest type there.
    files: ["scripts/**"],
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // generated / vendored / runtime output
    "src/generated/**",
    "uploads/**",
    "public/**",
  ]),
]);

export default eslintConfig;
