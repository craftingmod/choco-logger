# choco-logger

Logger utility for private use

## Example 

```ts
import { ChocoLogger } from "choco-logger"

ChocoLogger.configure({
  defaultNamespace: "logger",
})

const logger = new ChocoLogger("Main")
logger.info("Hello World!")
```
