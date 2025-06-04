OPENAI_API_KEY=
LOG_LEVEL=DEBUG
NODE_ENV=development
APP_VERSION= 0.0.1
AI_CONFIG_PATH=

- логирование - консоль
-

LOG_LEVEL=ERROR
appLogger.info("")
appLogger.warn("")
appLogger.error("")
appLogger.debug("")
const timer = appLogger.time("Приложение начало работу")
timer();

config yml or json
model:
provider: ONLY openai support now
name: model-name
temperature:
maxTokens:

functions:
name: eng name = function name in code
parameters:
type: 'string' | 'number' | 'boolean' | 'object' | 'array';
format: "email" or "phone" or unset - for base validate