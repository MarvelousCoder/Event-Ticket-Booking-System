import 'dotenv/config';
import { createApp } from './app';

const port = Number(process.env.PORT ?? 3000);

// Only this file starts a real server. app.ts stays easy to test.
createApp().listen(port, () => console.log(`API listening on port ${port}`));