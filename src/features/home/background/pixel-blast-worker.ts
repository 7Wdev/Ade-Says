import { serveRenderer } from '../canvas/serve-renderer';
import { createPixelRenderer } from './pixel-blast-renderer';

serveRenderer(createPixelRenderer);
