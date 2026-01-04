const winston = require('winston');
const path = require('path');

const logLevels = {
    error: 0,
    warn: 1,
    info: 2,
    http: 3,
    debug: 4,
};

const logColors = {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    http: 'magenta',
    debug: 'white',
};

winston.addColors(logColors);

const format = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
    winston.format.colorize({ all: true }),
    winston.format.printf(
        (info) => `${info.timestamp} ${info.level}: ${info.message}`
    )
);

const logger = winston.createLogger({
    levels: logLevels,
    format: winston.format.json(), // Default to JSON for files
    transports: [
        // Console transport with colors
        new winston.transports.Console({
            format: format,
        }),
        // Error log file
        new winston.transports.File({
            filename: path.join(__dirname, 'error.log'),
            level: 'error',
        }),
        // Combined log file
        new winston.transports.File({
            filename: path.join(__dirname, 'combined.log'),
        }),
    ],
});

module.exports = logger;
