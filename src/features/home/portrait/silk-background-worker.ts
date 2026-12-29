import { serveRenderer } from '../canvas/serve-renderer';
import { createSilkRenderer } from './silk-renderer';

serveRenderer(createSilkRenderer);
