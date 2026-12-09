import { Router } from 'express';
import { getMediaController } from '../controllers/media.controller.js';

const router = Router();

router.route('/I/media/:id').get(getMediaController);

export default router;