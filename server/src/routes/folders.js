import { Router } from 'express';
import mongoose from 'mongoose';
import Folder from '../models/Folder.js';
import Script from '../models/Script.js';
import { cacheDelete, cacheGet, cacheSet } from '../cache.js';

const router = Router();

router.get('/', async (_request, response, next) => {
  try {
    const cached = await cacheGet('folders:all');
    if (cached) {
      return response.json(cached);
    }
    const folders = await Folder.find().sort({ name: 1 }).lean();
    await cacheSet('folders:all', folders);
    return response.json(folders);
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (request, response, next) => {
  try {
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : '';
    if (!name || name.length > 40) {
      return response.status(400).json({ error: 'Folder names must be between 1 and 40 characters.' });
    }
    const folder = await Folder.create({ name });
    await cacheDelete('folders:all', 'scripts:all');
    return response.status(201).json(folder);
  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({ error: 'A folder with that name already exists.' });
    }
    return next(error);
  }
});

router.delete('/:id', async (request, response, next) => {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ error: 'Invalid folder id.' });
    }
    const folder = await Folder.findByIdAndDelete(request.params.id);
    if (!folder) {
      return response.status(404).json({ error: 'Folder not found.' });
    }
    await Script.updateMany({ folder: folder._id }, { $set: { folder: null } });
    await cacheDelete('folders:all', 'scripts:all');
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
