const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const path = require('path');

const app = express();
const PORT = 3000;

// Set CORS headers
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Simulated-Session, X-Stream-Optimization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    next();
});

// Host header wildcard / workaround to allow secure proxying
app.set('trust proxy', true);

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Configure local proxy for index.m3u8 and ts segments to avoid Mixed Content / CORS
// Redirect /proxy/... requests to http://45.170.130.224:8000/...
app.use('/proxy', createProxyMiddleware({
    target: 'http://45.170.130.224:8000',
    changeOrigin: true,
    pathRewrite: {
        '^/proxy': '', // remove /proxy prefix
    },
    on: {
        proxyReq: (proxyReq, req, res) => {
            // Log proxied requests for easier debugging
            console.log(`[Proxy Request] => ${req.method} ${req.url}`);

            // Inject simulated token headers or query params automatically
            const authHeader = req.headers['authorization'];
            const simulatedSession = req.headers['x-simulated-session'];

            if (authHeader) {
                proxyReq.setHeader('Authorization', authHeader);
            }
            if (simulatedSession) {
                proxyReq.setHeader('X-Simulated-Session', simulatedSession);
                proxyReq.setHeader('X-Proxy-Token-Sim', 'active');
            }

            // Add a friendly desktop user agent to look like standard client
            proxyReq.setHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        },
        proxyRes: (proxyRes, req, res) => {
            // Overwrite origin response CORS to permit wildcard on development/secured proxies
            proxyRes.headers['Access-Control-Allow-Origin'] = '*';
            proxyRes.headers['Access-Control-Allow-Headers'] = '*';
        },
        error: (err, req, res) => {
            console.error('[Proxy Error]:', err);
            res.status(500).send('Proxy Connection Failed.');
        }
    }
}));

// Fallback to index.html for SPA router (if any)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Bind to port 3000 on all interfaces
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`========================================`);
    console.log(`Tigo Sport Py app is running on:`);
    console.log(`Local: http://localhost:${PORT}`);
    console.log(`Network: http://0.0.0.0:${PORT}`);
    console.log(`========================================`);
});
