import { Router } from 'express';
import mongoose from 'mongoose';
import Folder from '../models/Folder.js';
import Script from '../models/Script.js';
import { cacheDelete, cacheGet, cacheSet } from '../cache.js';

const router = Router();
const editableFields = ['title', 'content', 'folder', 'font', 'fontSize', 'alignment'];

router.get('/', async (_request, response, next) => {
  try {
    const cached = await cacheGet('scripts:all');
    if (cached) {
      return response.json(cached);
    }
    const scripts = await Script.find().sort({ updatedAt: -1 }).populate('folder', 'name').lean();
    await cacheSet('scripts:all', scripts);
    return response.json(scripts);
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (request, response, next) => {
  try {
    const script = await Script.create({});
    await cacheDelete('scripts:all');
    return response.status(201).json(await script.populate('folder', 'name'));
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', async (request, response, next) => {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ error: 'Invalid script id.' });
    }
    if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
      return response.status(400).json({ error: 'Request body must be a JSON object.' });
    }
    const updates = Object.fromEntries(
      editableFields
        .filter((field) => Object.hasOwn(request.body, field))
        .map((field) => [field, request.body[field]]),
    );
    if (Object.keys(updates).length === 0) {
      return response.status(400).json({ error: 'Provide at least one script field to update.' });
    }
    if (updates.folder && !mongoose.isValidObjectId(updates.folder)) {
      return response.status(400).json({ error: 'Invalid folder id.' });
    }
    if (updates.folder && !(await Folder.exists({ _id: updates.folder }))) {
      return response.status(400).json({ error: 'Folder not found.' });
    }
    const script = await Script.findByIdAndUpdate(request.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('folder', 'name');
    if (!script) {
      return response.status(404).json({ error: 'Script not found.' });
    }
    await cacheDelete('scripts:all');
    return response.json(script);
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (request, response, next) => {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ error: 'Invalid script id.' });
    }
    const script = await Script.findByIdAndDelete(request.params.id);
    if (!script) {
      return response.status(404).json({ error: 'Script not found.' });
    }
    await cacheDelete('scripts:all');
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
