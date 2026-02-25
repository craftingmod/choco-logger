import type { ChalkInstance } from "chalk"
import Bun, { stripANSI } from "bun"
import chalk from "chalk"

export const EdgeRightChar = ""
export const EdgeLeftChar = ""

export enum LogLevel {
  Verbose,
  Debug,
  Info,
  Warning,
  Error,
}

export const LogLevelArray = [
  LogLevel.Verbose,
  LogLevel.Debug,
  LogLevel.Info,
  LogLevel.Warning,
  LogLevel.Error,
]

export const LogLevelMap: Record<LogLevel, string> = {
  [LogLevel.Verbose]: "verbose",
  [LogLevel.Debug]: "debug",
  [LogLevel.Info]: "info",
  [LogLevel.Warning]: "warning",
  [LogLevel.Error]: "error",
}

/**
 * 현재 시간 리턴
 */
export function getTimeStr() {
  const date = new Date()
  const year = pad2(date.getFullYear(), 4)
  const month = pad2(date.getMonth() + 1)
  const day = pad2(date.getDate())
  const hour = pad2(date.getHours())
  const minute = pad2(date.getMinutes())
  const sec = pad2(date.getSeconds())

  return `${year}-${month}-${day}|${hour}:${minute}:${sec}`
}

/**
 * 현재 시/분/초 리턴
 */
export function getCurrentHMS(useMs = false) {
  const date = new Date()
  const hour = pad2(date.getHours())
  const minute = pad2(date.getMinutes())
  const sec = pad2(date.getSeconds())
  if (!useMs) {
    return `${hour}:${minute}:${sec}`
  }
  const milliSec = pad2(date.getMilliseconds(), 3)
  return `${hour}:${minute}:${sec}.${milliSec}`
}

export function getCurrentYMD() {
  const date = new Date()
  const year = pad2(date.getFullYear(), 4)
  const month = pad2(date.getMonth()+1)
  const day = pad2(date.getDate())
  return `${year}-${month}-${day}`
}

/**
 * 1 -> 01 패딩
 */
export function pad2(num: number, ln = 2) {
  return String(num).padStart(ln, "0")
}

/**
 * 호출된 스크립트 이름
 * @returns 스크립트 이름, 함수 이름
 */
export function getScriptName(depth: number = 3) {
  // fallback
  const fallback = {
    filePath: "unknown",
    fileName: "unknown",
    fnName: "unknown",
  }

  const stack = new Error().stack
  if (stack == null) {
    return fallback
  }

  const stackArr = stack.split("\n")
  stackArr.unshift()
  if (stackArr.length <= 1) {
    return fallback
  }

  // 0: Error name
  // 1: getScriptName
  // 2: fn name of this
  // 3: call name
  let line = stackArr[depth] ?? "unknown"
  line = line.replace(process.cwd(), ".")

  let fnName = "unknown"
  if (line.indexOf("(") >= 0) {
    fnName = line.substring(line.indexOf("at") + 3, line.indexOf("(") - 1)
  }

  // (Path) 정규식 쿼리
  const filePaths = line.match(/\(.+?\)/i) ?? ["(unknown)"]
  // 0번째
  let filePath = filePaths[0] ?? "(unknown)"
  // 0번째를 경로로 변환
  filePath = filePath.substring(1, filePath.length - 1).replace(/\\/gi, "/")
  // : 제거
  if (filePath.indexOf(":") > 0) {
    filePath = filePath.substring(0, filePath.indexOf(":"))
  }
  const fileName = filePath.substring(filePath.lastIndexOf("/") + 1)

  return {
    filePath,
    fileName,
    fnName,
  }
}

/**
 * 문자열을 ln에 맞춥니다. (오른쪽 패딩)
 * @param str 문자열
 * @param ln 길이
 */
export function roundString(str: string, ln: number) {
  if (ln <= 0) {
    return str
  }
  if (str.length <= ln) {
    return str.padEnd(ln, " ")
  }
  const pivot = Math.floor(ln / 2) - 1
  const dot = "".padStart(ln - pivot * 2, ".")
  return `${str.substring(0, pivot)}${dot}${str.substring(str.length - pivot)}`
}

/**
 * String을 53비트 Hash화
 */
export function hash53(str: string, seed = 0) {
  let h1 = 0xdeadbeef ^ seed,
    h2 = 0x41c6ce57 ^ seed
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)

  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

/**
 * Check `tag` is enabled in `envStr`
 */
export function isEnabledTag(tag: string, envStr: string) {
  if (envStr.length <= 0) {
    return false
  }

  const splitted = envStr.toLowerCase().split(/, /)
  for (const part of splitted) {
    // Strictly equal
    if (part === tag) {
      return true
    }
    const asteriskPos = part.indexOf("*")
    // Asterisk query
    if (asteriskPos >= 0) {
      const asteriskPrefix = part.substring(0, asteriskPos)
      if (tag.toLowerCase().startsWith(asteriskPrefix)) {
        return true
      }
    }
  }
  return false
}

export function getEnvLevel(envStr: string, dfLevel: LogLevel) {
  if (/^\d+$/.exec(envStr) !== null) {
    return Math.max(
      Math.min(Number(envStr), LogLevel.Error),
      LogLevel.Verbose,
    ) as LogLevel
  }
  const lowEnvStr = envStr.trim().toLowerCase()
  for (const logLevel of LogLevelArray) {
    if (LogLevelMap[logLevel] === lowEnvStr) {
      return logLevel
    }
  }

  // Return default
  return dfLevel
}

export function getChalkColor(chalk: ChalkInstance, tag: string) {
  const colors = [
    chalk.blue,
    // chalk.blueBright,
    chalk.cyan,
    // chalk.cyanBright,
    chalk.green,
    // chalk.greenBright,
    chalk.magenta,
    // chalk.magentaBright,
    // chalk.red,
    // chalk.redBright,
    chalk.yellow,
    // chalk.yellowBright,
  ]

  const hashedIndex = BigInt(Bun.hash(tag)) % BigInt(colors.length)

  return colors[Number(hashedIndex)]
}

/**
 * Mock toString for unknown
 *
 * Well not perfectly implemented.
 */
export function toStringSomething(
  something: unknown,
  removeANSI = true,
): string {
  if (something === null) {
    return "null"
  }

  switch (typeof something) {
    case "bigint":
    case "number":
      return something.toString(10)
    case "boolean":
      return something ? "true" : "false"
    case "undefined":
      return "undefined"
    case "symbol":
    case "function":
      return something.toString()
    case "string": {
      // Remove ANSI first, then escape quotes
      const cleanStr = removeANSI ? stripANSI(something) : something
      const escapeStr = cleanStr.replace(/"/g, '\\"')
      return `"${escapeStr}"`
    }
  }

  if (Array.isArray(something)) {
    const children = something.map((value: unknown) => {
      return toStringSomething(value, removeANSI)
    })
    return `[ ${children.join(", ")} ]`
  }

  const jsonStr = JSON.stringify(
    something,
    (_, value) => {
      if (typeof value === "bigint") {
        return value.toString(10)
      }
      return value
    },
    2,
  )
  return removeANSI ? stripANSI(jsonStr) : jsonStr
}

/**
 * Convert milliseconds delta to human-readable string (debug library style)
 * Examples: "300ms", "45s", "5m 30s", "2h 15m"
 */
export function deltaMsToString(deltaMs: number) {
  // Less than 1 second: show milliseconds (rounded)
  if (deltaMs < 1000) {
    return `${Math.round(deltaMs)}ms`
  }

  const deltaSec = Math.floor(deltaMs / 1000)

  // Less than 1 minute: show seconds only (.1 digit)
  if (deltaSec < 60) {
    return `${Math.floor(deltaMs / 100) / 10}s`
  }

  const displaySec = deltaSec % 60
  const displayMin = Math.floor(deltaSec / 60) % 60

  // Less than 1 hour: show minutes and seconds
  if (deltaSec < 3600) {
    return `${displayMin}m${pad2(displaySec)}s`
  }

  const displayHour = Math.floor(deltaSec / 3600)

  // 1 hour or more: show hours and minutes (omit seconds for readability)
  // Note: If >= 24h, still show total hours (e.g., "25h 30m")
  return `${displayHour}h${pad2(displayMin)}m`
}

export function getLogLevelColor(logLevel: LogLevel) {
  switch (logLevel) {
    case LogLevel.Verbose:
      return chalk.bgWhite.black
    case LogLevel.Debug:
      return chalk.bgGreen.white
    case LogLevel.Info:
      return chalk.bgBlue.gray
    case LogLevel.Warning:
      return chalk.bgYellow.black
    case LogLevel.Error:
      return chalk.bgRed.black
  }
  // should be unreachable
  throw new Error(`Not implemented color of ${logLevel}`)
}

export function getLogLevelPostfix(logLevel: LogLevel) {
  switch (logLevel) {
    case LogLevel.Verbose:
      return chalk.white
    case LogLevel.Debug:
      return chalk.green
    case LogLevel.Info:
      return chalk.blue
    case LogLevel.Warning:
      return chalk.yellow
    case LogLevel.Error:
      return chalk.red
  }
  // should be unreachable
  throw new Error(`Not implemented color of ${logLevel}`)
}
