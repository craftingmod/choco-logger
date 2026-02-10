import { registerWorkerExporter } from "./index.ts"

declare var self: Worker

await registerWorkerExporter(self, {
  exportPath: "./test.db",
  type: "sqlite",
  suffixDate: true,
})