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