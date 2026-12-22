import { defineConfig } from "vite-plus";

// ponytail: check only the workspaces; spike, docs and mockups stay as written.
const ignorePatterns = ["spikes/**", "specs/**", "scratch/**", "docs/**", "promo/**", "*.md", "*.html", "**/prisma/generated/**"];

export default defineConfig({
  fmt: { ignorePatterns, printWidth: 120 },
  lint: { ignorePatterns, options: { typeAware: true, typeCheck: true } },
});
