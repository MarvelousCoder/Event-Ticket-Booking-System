import express from 'express';

// Tests can create their own app without opening a network port.
export function createApp() {
    const app = express();
    app.use(express.json()); 

    app.get('/api/health', (_req, res) => {
        res.status(200).json({ status: 'ok' });
    });

    return app;
}