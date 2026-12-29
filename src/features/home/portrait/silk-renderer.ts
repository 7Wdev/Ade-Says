import type { CanvasRenderer } from '../canvas/canvas-renderer';
import { isLinked, linkProgram } from '../canvas/shader-program';
import { fragmentShader, vertexShader } from './silk-shaders';

/** The cloth moves slowly, so 60 fps is enough on any screen. */
const MIN_FRAME_MS = 1000 / 75;

const GOOGLE_GREEN = [0x34 / 255, 0xa8 / 255, 0x53 / 255] as const;
const ROTATION_DEGREES = 30;
const UNIFORMS = {
  uNoiseIntensity: 0.7,
  uRotation: ROTATION_DEGREES * Math.PI / 180,
  uScale: 2,
  uSpeed: 4,
};

/** Two triangles that cover the canvas. */
const QUAD_VERTICES = new Float32Array([
  -1, -1,
  1, -1,
  -1, 1,
  -1, 1,
  1, -1,
  1, 1,
]);

export function createSilkRenderer(canvas: HTMLCanvasElement | OffscreenCanvas): CanvasRenderer | undefined {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  }) as WebGLRenderingContext | null;
  const program = gl && linkProgram(gl, vertexShader, fragmentShader);
  if (!program || !isLinked(gl, program)) return;

  const position = gl.getAttribLocation(program, 'aPosition');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTICES, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform3f(uniform('uColor'), ...GOOGLE_GREEN);
  for (const [name, value] of Object.entries(UNIFORMS)) gl.uniform1f(uniform(name), value);
  const time = uniform('uTime');
  const resolution = uniform('uResolution');

  let isRunning = false;
  let frame = 0;
  let elapsed = 0;
  let lastDrawAt = 0;

  const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 6);

  const render = (now: number) => {
    if (!isRunning) return;
    frame = requestAnimationFrame(render);
    if (now - lastDrawAt < MIN_FRAME_MS) return;

    elapsed += (now - lastDrawAt) / 10_000;
    lastDrawAt = now;
    gl.uniform1f(time, elapsed);
    draw();
  };

  return {
    setRunning(nextRunning) {
      if (isRunning === nextRunning) return;

      isRunning = nextRunning;
      if (isRunning) {
        lastDrawAt = performance.now();
        frame = requestAnimationFrame(render);
      } else {
        cancelAnimationFrame(frame);
      }
    },
    resize({ width, height }) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
      draw();
    },
  };
}
