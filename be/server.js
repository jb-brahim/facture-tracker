const express = require('express');
const dotenv = require('dotenv');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const cors = require('cors');
const compression = require('compression');
const connectDB = require('./config/db');
const logger = require('./logs/logger');

// Load env vars
dotenv.config();

// Connect to database
connectDB();

const app = express();

// Body parser
app.use(express.json({ limit: '10kb' }));

// Dev logging middleware
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Set security headers
app.use(helmet({
    crossOriginResourcePolicy: false,
}));

// Sanitize data
app.use(mongoSanitize());

// Enable CORS
const allowedOrigins = [
    'http://localhost:3000',
    'https://facture-tracker.vercel.app'
];

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        const isAllowed = allowedOrigins.includes(origin) ||
            origin.endsWith('.vercel.app') ||
            origin.includes('localhost') ||
            origin.includes('127.0.0.1');

        if (isAllowed) {
            callback(null, true);
        } else {
            console.warn(`CORS Blocked: ${origin}`);
            callback(new Error('Not allowed by CORS'), false);
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Enable pre-flight requests for all routes
app.options('*', cors());

// Compression
app.use(compression());

// Rate limiting
const limiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 mins
    max: 100
});
app.use('/api', limiter);

// Mount routers
const auth = require('./routes/authRoutes');
const suppliers = require('./routes/supplierRoutes');
const invoices = require('./routes/invoiceRoutes');
const stats = require('./routes/statsRoutes');
const notifications = require('./routes/notificationRoutes');
const sites = require('./routes/siteRoutes');
const payments = require('./routes/paymentRoutes');
const activityLogs = require('./routes/activityLogRoutes');
const errorHandler = require('./middlewares/error');

app.use('/api/v1/auth', auth);
app.use('/api/v1/suppliers', suppliers);
app.use('/api/v1/invoices', invoices);
app.use('/api/v1/stats', stats);
app.use('/api/v1/notifications', notifications);
app.use('/api/v1/sites', sites);
app.use('/api/v1/payments', payments);
app.use('/api/v1/activity-logs', activityLogs);

// Base route
app.get('/', (req, res) => {
    res.json({ message: 'Welcome to SOSAB Invoice Management API' });
});

// Error handling middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
    logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
    logger.error(`Error: ${err.message}`);
    // Close server & exit process
    server.close(() => process.exit(1));
});
