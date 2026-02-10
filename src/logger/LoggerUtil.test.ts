/**
 * Generated with Claude Sonnet 4.5
 */

import { expect, test } from "bun:test"
import {
  isEnabledTag,
  toStringSomething,
  deltaMsToString,
} from "./LoggerUtil.ts"

test("isEnabledTag - exact match", () => {
  expect(isEnabledTag("logger:main", "logger:main")).toBe(true)
  expect(isEnabledTag("app:database", "app:database")).toBe(true)
  expect(isEnabledTag("logger:main", "logger:sub")).toBe(false)
  expect(isEnabledTag("app:database", "logger:main")).toBe(false)
})

test("isEnabledTag - wildcard patterns", () => {
  // Prefix matching with *
  expect(isEnabledTag("logger:main", "logger:*")).toBe(true)
  expect(isEnabledTag("logger:sub", "logger:*")).toBe(true)
  expect(isEnabledTag("logger:main:detail", "logger:*")).toBe(true)
  expect(isEnabledTag("app:database", "logger:*")).toBe(false)

  // Match all with *
  expect(isEnabledTag("logger:main", "*")).toBe(true)
  expect(isEnabledTag("app:database", "*")).toBe(true)
  expect(isEnabledTag("anything", "*")).toBe(true)

  // Different prefixes
  expect(isEnabledTag("app:database", "app:*")).toBe(true)
  expect(isEnabledTag("app:cache", "app:*")).toBe(true)
  expect(isEnabledTag("logger:main", "app:*")).toBe(false)
})

test("isEnabledTag - multiple patterns (comma-separated)", () => {
  expect(isEnabledTag("logger:main", "logger:*, other:*")).toBe(true)
  expect(isEnabledTag("other:sub", "logger:*, other:*")).toBe(true)
  expect(isEnabledTag("app:database", "logger:*, other:*")).toBe(false)

  expect(isEnabledTag("logger:main", "logger:main, app:database")).toBe(true)
  expect(isEnabledTag("app:database", "logger:main, app:database")).toBe(true)
  expect(isEnabledTag("other:sub", "logger:main, app:database")).toBe(false)
})

test("isEnabledTag - edge cases", () => {
  // Empty environment string
  expect(isEnabledTag("logger:main", "")).toBe(false)
  expect(isEnabledTag("", "")).toBe(false)

  // Empty tag
  expect(isEnabledTag("", "logger:*")).toBe(false)
  expect(isEnabledTag("", "*")).toBe(true)

  // No match
  expect(isEnabledTag("logger:main", "other:*")).toBe(false)
  expect(isEnabledTag("app:database", "logger:*")).toBe(false)
})

test("isEnabledTag - complex scenarios", () => {
  // Multiple wildcards
  expect(isEnabledTag("logger:main", "app:*, logger:*, db:*")).toBe(true)
  expect(isEnabledTag("db:connection", "app:*, logger:*, db:*")).toBe(true)
  expect(isEnabledTag("other:test", "app:*, logger:*, db:*")).toBe(false)

  // Mix of exact and wildcard
  expect(isEnabledTag("logger:main", "logger:main, app:*")).toBe(true)
  expect(isEnabledTag("app:database", "logger:main, app:*")).toBe(true)
  expect(isEnabledTag("other:test", "logger:main, app:*")).toBe(false)
})

test("toStringSomething", () => {
  expect(toStringSomething(null)).toBe("null")
  expect(toStringSomething(undefined)).toBe("undefined")
  expect(toStringSomething(20)).toBe("20")
  expect(toStringSomething(30n)).toBe("30")
  expect(toStringSomething(true)).toBe("true")
  expect(toStringSomething("hello")).toBe(`"hello"`)
  expect(toStringSomething(["hello", "world"])).toBe(`[ "hello", "world" ]`)
})

test("deltaMsToString", () => {
  expect(deltaMsToString(0.7)).toBe("1ms")
  expect(deltaMsToString(300)).toBe("300ms")
  expect(deltaMsToString(45000)).toBe("45s")
  expect(deltaMsToString(330000)).toBe("5m30s") // 300 + 30
  expect(deltaMsToString(1000 * 3600 * 2)).toBe("2h00m")
})
