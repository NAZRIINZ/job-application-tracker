//// ============================================================
//// db.js - MySQL Database Connection Configuration
//// ============================================================

//// ============================================================
////Load environment variables
//require('dotenv').config();
////Import MySQL package
//const mysql = require('mysql2/promise');

//// ---------------------------------------------------------------
//// Check SSL configuration (secure communication between the backend and cloud database)
//// ---------------------------------------------------------------

//const useSSL = process.env.DB_SSL === 'true';
////Create database configuration
//const dbConfig = {
//  host:               process.env.DB_HOST     || 'localhost',
//  port:               parseInt(process.env.DB_PORT, 10) || 3306,
//  user:               process.env.DB_USER     || 'root',
//  password:           process.env.DB_PASSWORD || '',
//  database:           process.env.DB_DATABASE || 'job_tracker',
//  waitForConnections: true,
//  connectionLimit:    10,
//  queueLimit:         0,
//  connectTimeout: 30000,
//  dateStrings: true,    // 30s — prevents hanging on slow cloud DB
//  // Keep connections alive so the pool doesn't use stale closed connections
//  // (important on Render free tier which sleeps between requests)
//  enableKeepAlive:    true,
//  keepAliveInitialDelay: 10000,       // Send keep-alive ping every 10s
//  // SSL: required by Aiven, AWS RDS, PlanetScale, and most cloud MySQL providers
//  ...(useSSL && {
//    ssl: {
//      rejectUnauthorized: false,      // Works without downloading the CA cert file
//    },
//  }),
//};

//// ---------------------------------------------------------------
//// Display database details in the terminal.
//// ---------------------------------------------------------------
//console.log('\n🔌 Attempting MySQL connection...');
//console.log(`   Host:     ${dbConfig.host}`);
//console.log(`   Port:     ${dbConfig.port}`);
//console.log(`   Database: ${dbConfig.database}`);
//console.log(`   User:     ${dbConfig.user}`);

//// ---------------------------------------------------------------
//// Create connection pool
//// ---------------------------------------------------------------
//let pool = null;
////Create connectDB() function
//async function connectDB() {
//  try {
//    // Create the connection pool using mysql2/promise
//    pool = mysql.createPool(dbConfig);

//    // Test the connection by acquiring a connection from the pool
//    const connection = await pool.getConnection();
//    console.log('✅ Connected to MySQL database successfully!\n');
//    connection.release();

//    return pool;
//  } catch (err) {
//    console.error('\n❌ MySQL connection failed!');
//    console.error(`   Error: ${err.message}\n`);
//    //Handle different database errors
//    const msg = err.message.toLowerCase();
//    const code = err.code || '';

//      // This checks which type of error occurred
//    if (code === 'ER_ACCESS_DENIED_ERROR' || msg.includes('access denied')) {
//      console.error('📌 FIX — Access denied (wrong username or password):');
//      console.error('   1. Check DB_USER and DB_PASSWORD in your backend/.env file');
//      console.error('   2. Verify your MySQL root password in MySQL Workbench');
//    } else if (code === 'ER_BAD_DB_ERROR' || msg.includes('unknown database')) {
//      console.error(`📌 FIX — Database "${dbConfig.database}" does not exist:`);
//      console.error('   1. Open MySQL Workbench');
//      console.error('   2. Open and run database/schema.sql to create the "job_tracker" database and tables');
//    } else if (code === 'ECONNREFUSED' || msg.includes('connect econnrefused')) {
//      console.error('📌 FIX — Connection refused (MySQL server is not running or wrong port):');
//      console.error('   1. Make sure your local MySQL service is running (e.g. Services -> MySQL80)');
//      console.error(`   2. Verify that MySQL is listening on port ${dbConfig.port}`);
//    } else if (code === 'ENOTFOUND' || msg.includes('getaddrinfo')) {
//      console.error('📌 FIX — Host not found:');
//      console.error(`   Check DB_HOST in backend/.env: "${dbConfig.host}" is not reachable.`);
//    }

//    console.error('\n   See README.md for full setup instructions.\n');
//    process.exit(1);
//  }
//}
////Create getPool() function
//function getPool() {
//  if (!pool) {
//    throw new Error('Database not connected. Call connectDB() first.');
//  }
//  return pool;
//}
////allow route files to import functions
//module.exports = { connectDB, getPool };

// ============================================================
// db.js - MySQL Database Connection Configuration
// ============================================================

// Load environment variables
require('dotenv').config();

// Import required packages
const mysql = require('mysql2/promise');
const fs = require('fs');

// ------------------------------------------------------------
// SSL Configuration
// ------------------------------------------------------------

const useSSL = process.env.DB_SSL === 'true';
const caPath = process.env.DB_SSL_CA;

let sslConfig;

if (useSSL) {
    if (caPath) {
        if (!fs.existsSync(caPath)) {
            throw new Error(`MySQL SSL CA certificate not found: ${caPath}`);
        }

        sslConfig = {
            ca: fs.readFileSync(caPath, 'utf8'),
            rejectUnauthorized: true,
        };
    } else {
        console.warn(
            '⚠️ DB_SSL_CA not configured. Using SSL without CA verification.'
        );

        sslConfig = {
            rejectUnauthorized: false,
        };
    }
}

// ------------------------------------------------------------
// Database Configuration
// ------------------------------------------------------------

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'job_tracker',

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 30000,

    dateStrings: true,

    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,

    ...(sslConfig && {
        ssl: sslConfig,
    }),
};

// ------------------------------------------------------------
// Display Database Configuration
// ------------------------------------------------------------

console.log('\n🔌 Attempting MySQL connection...');
console.log(`   Host: ${dbConfig.host}`);
console.log(`   Port: ${dbConfig.port}`);
console.log(`   Database: ${dbConfig.database}`);
console.log(`   User: ${dbConfig.user}`);
console.log(`   SSL: ${useSSL ? 'Enabled' : 'Disabled'}`);

// ------------------------------------------------------------
// Create Connection Pool
// ------------------------------------------------------------

let pool = null;

async function connectDB() {
    try {
        pool = mysql.createPool(dbConfig);

        // Test database connection
        const connection = await pool.getConnection();

        console.log('✅ Connected to MySQL database successfully!\n');

        connection.release();

        return pool;

    } catch (err) {
        console.error('\n❌ MySQL connection failed!');
        console.error(`   Error: ${err.message}\n`);

        const msg = err.message.toLowerCase();
        const code = err.code || '';

        if (
            code === 'ER_ACCESS_DENIED_ERROR' ||
            msg.includes('access denied')
        ) {
            console.error('📌 FIX — Access denied:');
            console.error('   Check DB_USER and DB_PASSWORD.');

        } else if (
            code === 'ER_BAD_DB_ERROR' ||
            msg.includes('unknown database')
        ) {
            console.error('📌 FIX — Database does not exist:');
            console.error(`   Check DB_DATABASE: ${dbConfig.database}`);

        } else if (
            code === 'ECONNREFUSED' ||
            msg.includes('connect econnrefused')
        ) {
            console.error('📌 FIX — Connection refused:');
            console.error('   Check the database server and port.');

        } else if (
            code === 'ENOTFOUND' ||
            msg.includes('getaddrinfo')
        ) {
            console.error('📌 FIX — Database hostname not found:');
            console.error(`   Check DB_HOST: ${dbConfig.host}`);
            console.error('   Verify that your database service is running.');

        } else if (
            msg.includes('certificate') ||
            msg.includes('ssl') ||
            msg.includes('tls')
        ) {
            console.error('📌 FIX — SSL connection problem:');
            console.error('   Check DB_SSL and DB_SSL_CA.');
        }

        // Close pool if connection fails
        if (pool) {
            await pool.end().catch(() => { });
            pool = null;
        }

        process.exit(1);
    }
}

// ------------------------------------------------------------
// Get Database Pool
// ------------------------------------------------------------

function getPool() {
    if (!pool) {
        throw new Error(
            'Database not connected. Call connectDB() first.'
        );
    }

    return pool;
}

// ------------------------------------------------------------
// Export Database Functions
// ------------------------------------------------------------

module.exports = {
    connectDB,
    getPool,
};

