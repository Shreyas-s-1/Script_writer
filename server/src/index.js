import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import folderRoutes from './routes/folders.js';
import scriptRoutes from './routes/scripts.js';
import { isRedisReady } from './cache.js';

const app = express();
const port = Number(process.env.PORT) || 5000;
const clientBuild = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (_request, response) => response.json({
  status: 'ok',
  redis: isRedisReady() ? 'connected' : 'unavailable',
}));
app.use('/api/scripts', scriptRoutes);
app.use('/api/folders', folderRoutes);
app.use('/api', (_request, response) => response.status(404).json({ error: 'API route not found.' }));
if (existsSync(clientBuild)) {
  app.use(express.static(clientBuild));
  app.get('*', (_request, response) => response.sendFile(path.join(clientBuild, 'index.html')));
}
app.use((error, _request, response, _next) => {
  console.error(error);
  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return response.status(400).json({ error: error.message });
  }
  return response.status(error.status || 500).json({
    error: error.status ? error.message : 'Something went wrong. Please try again.',
  });
});

try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/scriptwriter');
  app.listen(port, () => console.log(`Scriptwriter API listening on port ${port}`));
} catch (error) {
  console.error('Unable to connect to MongoDB. Check MONGO_URI and make sure MongoDB is running.', error);
  process.exitCode = 1;
}
