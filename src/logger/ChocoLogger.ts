import {
  isEnabledTag,
  LogLevel,
  getEnvLevel,
  LogLevelArray,
  getCurrentHMS,
  LogLevelMap,
  deltaMsToString,
  getLogLevelColor,
  EdgeRightChar,
  getChalkColor,
  toStringSomething,
  getCurrentYMD,
} from "./LoggerUtil.ts"
import type { ChalkInstance } from "chalk"
import supportsColor from "supports-color"
import { stripANSI } from "bun"
import chalk from "chalk"
import type { LoggerMessage } from "../worker/BaseExporter.ts"

const tagBg = "#333333"
const timeBg = "#111111"
/**
 * Logger class
 */
export class ChocoLogger {
  private static defaultNamespace: string = "chocologger"
  private static exportWorker: Worker | null = null
  private static tagPadding = 20
  private static onlyLogOnDebug = false

  protected readonly namespace: string
  protected readonly tag: string
  protected readonly tagMerged: string

  protected readonly enabledByTag: boolean
  protected readonly enabledByLevel: number
  protected readonly useColorStdout: boolean
  protected readonly useColorStderr: boolean
  protected readonly lastLogTime: Record<LogLevel, number>

  // Cached chalk instances for performance
  protected readonly tagColorFn: ChalkInstance
  protected readonly deltaColorFn: ChalkInstance
  protected readonly edgeColorFn: ChalkInstance
  protected readonly tagBgChalk: ChalkInstance
  protected readonly timeBgChalk: ChalkInstance
  protected readonly timeBgGrayFn: ChalkInstance
  protected readonly timeBgTagBgEdgeFn: ChalkInstance
  protected readonly tagColorInverseFn: ChalkInstance

  /**
   * Configure logger's namespace and export worker
   */
  public static configure(
    options: Partial<{
      defaultNamespace: string
      exportWorker: Worker | null
      tagPadding: number
      onlyLogOnDebug: boolean
    }>,
  ) {
    if (options.defaultNamespace !== undefined) {
      this.defaultNamespace = options.defaultNamespace
    }
    if (options.exportWorker !== undefined) {
      this.exportWorker = options.exportWorker
    }
    if (options.tagPadding !== undefined) {
      this.tagPadding = Math.max(0, options.tagPadding)
    }
    if (options.onlyLogOnDebug !== undefined) {
      this.onlyLogOnDebug = options.onlyLogOnDebug
    }
  }

  public constructor(
    tagOrOptions:
      | string
      | {
          tag: string
          ns?: string
        },
  ) {
    if (typeof tagOrOptions === "string") {
      this.namespace = ChocoLogger.defaultNamespace
      this.tag = tagOrOptions
    } else {
      this.namespace = tagOrOptions.ns ?? ChocoLogger.defaultNamespace
      this.tag = tagOrOptions.tag
    }

    this.enabledByTag = isEnabledTag(
      `${this.namespace}:${this.tag.replaceAll(".", ":")}`,
      process.env.DEBUG ?? "",
    )
    this.enabledByLevel = getEnvLevel(
      process.env.DEBUG_LEVEL ?? "1",
      LogLevel.Debug,
    )

    const globalColor = Number(process.env.DEBUG_COLORS ?? "1") >= 1
    this.useColorStdout = supportsColor.stdout && globalColor
    this.useColorStderr = supportsColor.stderr && globalColor
    this.lastLogTime = this.initLastTime()

    // Initialize cached chalk instances for performance
    this.tagMerged = `${this.namespace}:${this.tag}`
    this.tagBgChalk = chalk.bgHex(tagBg)
    this.timeBgChalk = chalk.bgHex(timeBg)
    this.tagColorFn = getChalkColor(this.tagBgChalk, this.tagMerged)
    this.deltaColorFn = getChalkColor(this.timeBgChalk, this.tagMerged)
    this.edgeColorFn = getChalkColor(chalk, this.tagMerged)
    // Pre-build frequently used chalk chains
    this.timeBgGrayFn = this.timeBgChalk.gray
    this.timeBgTagBgEdgeFn = this.timeBgChalk.hex(tagBg).inverse
    this.tagColorInverseFn = this.tagColorFn.inverse
  }

  public verbose(...msg: unknown[]) {
    this.log(LogLevel.Verbose, msg)
  }

  public debug(...msg: unknown[]) {
    this.log(LogLevel.Debug, msg)
  }

  public info(...msg: unknown[]) {
    this.log(LogLevel.Info, msg)
  }

  public warning(...msg: unknown[]) {
    this.log(LogLevel.Warning, msg)
  }

  public error(...msg: unknown[]) {
    this.log(LogLevel.Error, msg)
  }

  protected log(level: LogLevel, messages: unknown[]) {
    if (!this.checkEnabled(level)) {
      return
    }
    const timeDelta = performance.now() - this.lastLogTime[level]
    const printFn = level >= LogLevel.Error ? console.error : console.log
    const useColor =
      level >= LogLevel.Error ? this.useColorStderr : this.useColorStdout
    const currentDate = Date.now()

    if (useColor) {
      // Color
      this.logBeauty({
        print: printFn,
        level: level,
        messages,
        timeDelta,
      })
    } else {
      // No Color
      this.logPlain({
        print: printFn,
        level: level,
        messages,
        timeDelta,
      })
    }
    if (ChocoLogger.exportWorker != null) {
      ChocoLogger.exportWorker.postMessage({
        type: "log",
        namespace: this.namespace,
        tag: this.tag,
        logLevel: level,
        timeDelta: Math.round(timeDelta),
        messages: messages.map((value) => {
          if (typeof value === "string") {
            return stripANSI(value)
          }
          return toStringSomething(value, true)
        }),
        timestamp: currentDate,
      } satisfies LoggerMessage)
    }
    this.lastLogTime[level] = performance.now()
  }
  protected logPlain(params: {
    print: (...messages: unknown[]) => void
    level: LogLevel
    messages: unknown[]
    timeDelta: number
  }) {
    const { print, level, messages, timeDelta } = params
    const plainMessages = messages.map((value) => {
      if (typeof value === "string") {
        return stripANSI(value)
      }
      return value
    })
    print(
      LogLevelMap[level].charAt(0).toUpperCase(), // I
      getCurrentYMD(), // 2026-02-02
      getCurrentHMS(true), // 22:55:11
      deltaMsToString(timeDelta).padStart(6), // 1s (Delta)
      `[${this.tag}]`, // Tag
      ...plainMessages, // Message
    )
  }

  protected logBeauty(params: {
    print: (...messages: unknown[]) => void
    level: LogLevel
    messages: unknown[]
    timeDelta: number
  }) {
    const { print, level, messages, timeDelta } = params

    let header = ""
    // LogLevel
    const logLevelChar = LogLevelMap[level].charAt(0).toUpperCase()
    const logLevelColor = getLogLevelColor(level)
    header += logLevelColor.bold(` ${logLevelChar} `)
    // >
    header += logLevelColor.gray.inverse(EdgeRightChar)
    // Time
    header += chalk.bgGray.white(` ${getCurrentHMS(true)} `)
    // >
    header += this.timeBgGrayFn(EdgeRightChar)
    // Delta time
    header += this.deltaColorFn(` ${deltaMsToString(timeDelta).padStart(6)} `)
    // >
    header += this.timeBgTagBgEdgeFn(EdgeRightChar)
    // Tag
    const tagWidth = Bun.stringWidth(this.tag)
    const paddedTag =
      this.tag + " ".repeat(Math.max(0, ChocoLogger.tagPadding - tagWidth))
    header += this.tagColorFn(` ${paddedTag} `)

    // Check line separator
    const hasLineSep = messages.some((value) => {
      switch (typeof value) {
        case "string":
          return value.includes("\n")
        case "object":
          return true
        default:
          return false
      }
    })

    // >
    header += this.tagColorInverseFn(EdgeRightChar)
    // >
    header += this.edgeColorFn(EdgeRightChar)

    // Separate print
    if (hasLineSep) {
      print(header)
      print(...messages, "\n")
    } else {
      print(header, ...messages)
    }
  }

  private checkEnabled(level: LogLevel) {
    // INFO and above (INFO, WARNING, ERROR) are always enabled like Android Log.i/w/e (except `onlyLogOnDebug` option)
    if (!ChocoLogger.onlyLogOnDebug && level >= LogLevel.Info) {
      return level >= this.enabledByLevel
    }
    // VERBOSE and DEBUG require tag check like Android Log.v/d
    return this.enabledByTag && level >= this.enabledByLevel
  }

  private initLastTime() {
    const lastTime: Record<LogLevel, number> = Object.create(null)
    const nowTime = performance.now()
    for (const logLevel of LogLevelArray) {
      lastTime[logLevel] = nowTime
    }
    return lastTime
  }
}
