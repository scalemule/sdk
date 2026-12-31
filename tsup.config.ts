import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/flags/server.ts", "src/engagement/server.ts", "src/deals/server.ts"],
  format: ["cjs", "esm"],
  dts: true,
  clean: true,
  splitting: false,
  noExternal: ["@scalemule/ui"],
  external: ["browser-image-compression"],
});
