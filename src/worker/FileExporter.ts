import {
  BaseExporter,
  type CloseMessage,
  type LoggerMessage,
} from "./BaseExporter.ts"
import { LogLevelMap, deltaMsToString } from "../logger/LoggerUtil.ts"
import Bun from "bun"

export async function registerHandlerFile(worker: Worker, exportPath: string) {
  const fileExporter: BaseExporter = new FileExporter(exportPath)
  await fileExporter.init()

  worker.addEventListener(
    "message",
    async (event: Bun.BunMessageEvent<LoggerMessage | CloseMessage>) => {
      if (event.data.type === "close") {
        await fileExporter.close()
        worker.terminate()
        return
      }
      await fileExporter.handleLog(event.data)
    },
  )

  worker.addEventListener("close", async () => {
    await fileExporter.close()
  })
}

/**
 * Plain text log exporter
 *
 * Output format (fixed-width columns, no color):
 * ```
 * INFO    2026-02-10 17:03:32.123  +  142ms  http.request          GET /api/users 200
 * WARNING 2026-02-10 17:03:33.456  +  1.3s   auth.middleware       Token expired
 * ERROR   2026-02-10 17:03:35.789  +   10s   critical.system       Out of memory
 * ```
 *
 * Column order: LogLevel → Timestamp → TimeDelta → Tag → Message
 */
export class FileExporter extends BaseExporter {
  private readonly file: Bun.BunFile
  private readonly writer: Bun.FileSink
  private lastFlushed = performance.now()

  /** "WARNING" = 7 chars (longest level name) */
  private static readonly LEVEL_WIDTH = 7
  /** Right-aligned delta string width (e.g. "  142ms", " 5m30s") */
  private static readonly DELTA_WIDTH = 7
  /** Tag column width for consistent alignment */
  private static readonly TAG_WIDTH = 20

  public constructor(path: string, addTime = true) {
    super(path, addTime)
    this.file = Bun.file(path)
    this.writer = this.file.writer()
  }

  public override init() {
    // FileSink handles file creation automatically
  }

  public override handleLog(log: LoggerMessage) {
    const level = LogLevelMap[log.logLevel]
      .toUpperCase()
      .padEnd(FileExporter.LEVEL_WIDTH)

    const time = formatTimestamp(log.timestamp)

    const delta = deltaMsToString(log.timeDelta).padStart(
      FileExporter.DELTA_WIDTH,
    )

    const tag = log.tag.padEnd(FileExporter.TAG_WIDTH)

    const message = log.messages.join(" ")

    // LogLevel, Timestamp, TimeDelta, Tag, Message
    this.writer.write(`${level} ${time}  +${delta}  ${tag} ${message}\n`)

    const nowTime = performance.now()
    if (nowTime - this.lastFlushed >= 5000) {
      this.writer.flush()
      this.lastFlushed = nowTime
    }
  }

  public override async close() {
    await this.writer.end()
  }
}

/**
 * Format epoch milliseconds to "YYYY-MM-DD HH:mm:ss.SSS"
 */
function formatTimestamp(epochMs: number): string {
  const d = new Date(epochMs)
  const Y = d.getFullYear()
  const M = String(d.getMonth() + 1).padStart(2, "0")
  const D = String(d.getDate()).padStart(2, "0")
  const h = String(d.getHours()).padStart(2, "0")
  const m = String(d.getMinutes()).padStart(2, "0")
  const s = String(d.getSeconds()).padStart(2, "0")
  const ms = String(d.getMilliseconds()).padStart(3, "0")
  return `${Y}-${M}-${D} ${h}:${m}:${s}.${ms}`
}
