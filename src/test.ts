import { sleep } from "bun"
import Chalk from "chalk"
import Path from "node:path"
import { ChocoLogger, requestWorkerClose } from "./index.ts"

const exportWorker = new Worker(
  Path.resolve(import.meta.dir, "exporter-worker.ts"),
)

ChocoLogger.configure({
  defaultNamespace: "mylogger",
  exportWorker: exportWorker,
})

const logger = new ChocoLogger("TestMain")
const logger2 = new ChocoLogger("TestMain2")

logger.info("Hello World!")
// await sleep(1000)

logger.info("Hi", { test: 53, test2: "Hello" }, null, undefined, "Hello")

logger2.verbose({ test2: 'Hi "Ditto"!' })

logger.debug(['Di"tto"', 'D"itto!"', "["])

logger2.warning(Chalk.bgCyan(" "), Chalk.bgGreen(" "))

requestWorkerClose(exportWorker)
