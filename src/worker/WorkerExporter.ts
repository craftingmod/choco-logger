import type { BaseExporter, CloseMessage, LoggerMessage } from "./BaseExporter.ts"
import { FileExporter } from "./FileExporter.ts"
import { SQLiteExporter } from "./SQLiteExporter.ts"

export async function registerWorkerExporter(worker: Worker, options: {
  exportPath: string,
  type: "file" | "sqlite",
  suffixDate?: boolean,
}) {
  const exportPath = options.exportPath

  let exporter: BaseExporter
  if (options.type === "file") {
    exporter = new FileExporter(exportPath, options.suffixDate ?? true)
  } else {
    exporter = new SQLiteExporter(exportPath, options.suffixDate ?? false)
  }
  await exporter.init()

  worker.addEventListener(
    "message",
    async (event: Bun.BunMessageEvent<LoggerMessage | CloseMessage>) => {
      if (event.data.type === "close") {
        await exporter.close()
        worker.terminate()
        return
      }
      await exporter.handleLog(event.data)
    },
  )

  worker.addEventListener("close", async () => {
    await exporter.close()
  })
}

export function requestWorkerClose(worker: Worker) {
  worker.postMessage({
    type: "close",
  } satisfies CloseMessage)
}
