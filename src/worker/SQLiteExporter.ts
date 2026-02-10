import { BaseExporter, type LoggerMessage } from "./BaseExporter.ts"
import { Database, type Statement } from "bun:sqlite"

export async function registerHandlerSQLite(
  worker: Worker,
  exportPath: string,
) {
  const sqliteExporter: BaseExporter = new SQLiteExporter(exportPath)
  await sqliteExporter.init()

  worker.addEventListener(
    "message",
    async (event: Bun.BunMessageEvent<LoggerMessage>) => {
      await sqliteExporter.handleLog(event.data)
    },
  )

  worker.addEventListener("close", async () => {
    await sqliteExporter.close()
  })
}

export class SQLiteExporter extends BaseExporter {
  private readonly database: Database

  /**
   * Prepared statement cache per table (namespace)
   * Key: sanitized table name
   */
  private readonly stmtCache: Map<string, Statement> = new Map()

  /**
   * Track which tables have been created
   */
  private readonly createdTables: Set<string> = new Set()

  public constructor(path: string, addTime = false) {
    super(path, addTime)
    this.database = new Database(this.path, {
      strict: true,
      create: true,
    })
  }

  public override init() {
    // WAL mode for better write performance with auto-commit
    // This significantly reduces fsync overhead per INSERT
    this.database.run("PRAGMA journal_mode=WAL")

    // Synchronous NORMAL: good balance between safety and speed
    // In WAL mode, NORMAL guarantees durability against application crashes
    // Only a power failure during a WAL commit could cause data loss
    this.database.run("PRAGMA synchronous=NORMAL")
  }

  public override handleLog(log: LoggerMessage) {
    const tableName = this.sanitizeTableName(log.namespace)

    // Ensure table exists (cached check to avoid repeated SQL)
    if (!this.createdTables.has(tableName)) {
      this.createTable(tableName)
      this.createdTables.add(tableName)
    }

    // Get or create prepared statement for this table
    let stmt = this.stmtCache.get(tableName)
    if (stmt === undefined) {
      stmt = this.database.prepare(
        `INSERT INTO "${tableName}" (tag, logLevel, timeDelta, messages, timestamp) VALUES (?, ?, ?, ?, ?)`,
      )
      this.stmtCache.set(tableName, stmt)
    }

    // Join messages with space separator (Node.js console.log style)
    const joinedMessages = log.messages.join(" ")

    // Execute INSERT with auto-commit (WAL mode handles performance)
    // logLevel: Number Enum as-is (e.g., 0=Verbose, 1=Debug, 2=Info, 3=Warning, 4=Error)
    // timeDelta: ms number as-is
    // timestamp: Date.now() integer as-is
    stmt.run(
      log.tag, // TEXT - may contain "." characters
      log.logLevel, // INTEGER - LogLevel enum value
      Math.round(log.timeDelta), // INTEGER - milliseconds (performance.now() delta, no decimals)
      joinedMessages, // TEXT - space-joined messages
      log.timestamp, // INTEGER - Date.now() epoch ms
    )
  }

  public override close() {
    // Finalize all prepared statements before closing
    for (const stmt of this.stmtCache.values()) {
      stmt.finalize()
    }
    this.stmtCache.clear()
    this.createdTables.clear()

    this.database.close()
  }

  /**
   * Create a STRICT mode table for the given namespace
   *
   * STRICT mode enforces:
   * - Column type checking (no type affinity surprises)
   * - Only allowed types: INT, INTEGER, REAL, TEXT, BLOB, ANY
   *
   * Schema:
   * - id: INTEGER PRIMARY KEY (auto-increment rowid alias)
   * - tag: TEXT NOT NULL (logger tag, may contain "." like "http.request")
   * - logLevel: INTEGER NOT NULL (LogLevel enum: 0~4)
   * - timeDelta: INTEGER NOT NULL (milliseconds from performance.now() delta)
   * - messages: TEXT NOT NULL (space-joined message strings)
   * - timestamp: INTEGER NOT NULL (Date.now() epoch milliseconds)
   */
  private createTable(tableName: string) {
    this.database.run(`
      CREATE TABLE IF NOT EXISTS "${tableName}" (
        id INTEGER PRIMARY KEY,
        tag TEXT NOT NULL,
        logLevel INTEGER NOT NULL,
        timeDelta INTEGER NOT NULL,
        messages TEXT NOT NULL,
        timestamp INTEGER NOT NULL
      ) STRICT
    `)
  }

  /**
   * Sanitize namespace to valid SQLite table name
   *
   * - Replace characters that are problematic in identifiers
   * - Always quote with double quotes for safety
   * - Prevent SQL injection through table names
   */
  private sanitizeTableName(namespace: string): string {
    // Replace double quotes with underscores to prevent escaping issues
    // Replace other problematic characters
    return namespace.replace(/"/g, "_").replace(/[\x00]/g, "_") // null bytes
  }
}
