import { mkdir } from "node:fs/promises";

import pino, { type LoggerOptions } from "pino";
import pretty from "pino-pretty";

const logLevel = process.env.LOG_LEVEL ?? "info";
// `node --test` sets NODE_TEST_CONTEXT in test processes
const nodeEnv = process.env.NODE_ENV ?? (process.env.NODE_TEST_CONTEXT ? "test" : "development");

const logDir = "data/logs";

const usesLogDir = nodeEnv === "production";
if (usesLogDir) {
    await mkdir(logDir, { recursive: true });
}

const loggingConfigs = {
    development: {
        level: logLevel,
        transport: {
            target: "pino-pretty",
            options: {
                colorize: true,
                ignore: "pid,hostname",
            },
        },
    },
    test: {
        level: logLevel,
    },
    production: {
        level: logLevel,
        transport: {
            targets: [
                {
                    // Multiple transport targets don't inherit the global log level.
                    // Define levels explicitly
                    target: "pino-pretty",
                    level: logLevel,
                    options: {
                        colorize: true,
                        ignore: "pid,hostname",
                    },
                },
                {
                    target: "pino/file",
                    level: "info",
                    options: {
                        destination: `${logDir}/error.log`,
                    },
                },
            ],
        },
    },
} as Record<string, LoggerOptions>;

const loggingConfig = loggingConfigs[nodeEnv];

// Transports run in a worker thread, which sometimes keeps test processes alive after all tests finished
export default nodeEnv === "test"
    ? pino(loggingConfig, pretty({ colorize: false, ignore: "pid,hostname", sync: true }))
    : pino(loggingConfig);
