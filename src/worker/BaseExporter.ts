import type { LogLevel } from "../logger/LoggerUtil.ts"

export interface LoggerMessage {
  type: "log"
  namespace: string
  tag: string
  logLevel: LogLevel
  timeDelta: number
  messages: string[]
  timestamp: number
}

export interface CloseMessage {
  type: "close"
}

export abstract class BaseExporter {
  protected readonly path: string
  public constructor(path: string, addTime = false) {
    this.path = addTime ? addTimestampToPath(path) : path
  }

  public abstract init(): Promise<void> | void

  public abstract handleLog(log: LoggerMessage): Promise<void> | void

  public abstract close(): Promise<void> | void
}

function addTimestampToPath(path: string): string {
  const now = new Date()
  const timestamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("")

  const lastDotIndex = path.lastIndexOf(".")
  if (lastDotIndex === -1) {
    // No extension found
    return `${path}-${timestamp}`
  }

  const basePath = path.substring(0, lastDotIndex)
  const extension = path.substring(lastDotIndex)
  return `${basePath}-${timestamp}${extension}`
}
