import type { CanvasSize } from '../canvas/canvas-renderer';
import { isLinked, linkProgram } from '../canvas/shader-program.ts';
import { createPixelField, type Ripples } from './pixel-blast-field.ts';
import { fragmentShader, vertexShader } from './pixel-blast-shaders.ts';

/** Size of one square in CSS pixels. */
const PIXEL_SIZE = 4;
const CELL_SIZE = 8 * PIXEL_SIZE;
/** One triangle that covers the whole canvas. */
const TRIANGLE_VERTICES = new Float32Array([-1, -1, 3, -1, -1, 3]);

type RenderCanvas = HTMLCanvasElement | OffscreenCanvas;

const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

async function buildProgram(gl: WebGLRenderingContext) {
  const parallelCompile = gl.getExtension('KHR_parallel_shader_compile');
  const program = linkProgram(gl, vertexShader, fragmentShader);
  if (!program) return;

  // Asking for the link status too early blocks the page.
  while (
    parallelCompile
    && !gl.isContextLost()
    && !gl.getProgramParameter(program, parallelCompile.COMPLETION_STATUS_KHR)
  ) await nextFrame();
  if (isLinked(gl, program)) return program;
}

function getContext(canvas: RenderCanvas) {
  return canvas.getContext('webgl', {
    // An opaque canvas saves a full-screen blend per frame.
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
    premultipliedAlpha: true,
  }) as WebGLRenderingContext | null;
}

export async function createPixelScene(canvas: RenderCanvas) {
  const gl = getContext(canvas);
  const program = gl && await buildProgram(gl);
  if (!program) return;

  const position = gl.getAttribLocation(program, 'aPosition');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, TRIANGLE_VERTICES, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const resolution = uniform('uResolution');
  const fieldOrigin = uniform('uFieldOrigin');
  const fieldResolution = uniform('uFieldResolution');
  const pixelSize = uniform('uPixelSize');

  const field = createPixelField();
  let scaledPixelSize = 0;
  let columns = 0;
  let rows = 0;

  return {
    /** Returns whether the size really changed, because that clears the canvas. */
    resize({ width, height, dpr }: CanvasSize) {
      if (canvas.width === width && canvas.height === height && scaledPixelSize === PIXEL_SIZE * dpr) return false;

      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      scaledPixelSize = PIXEL_SIZE * dpr;
      field.resize(width, height, CELL_SIZE * dpr);
      const { size } = field;

      // A mobile toolbar resizes the canvas without changing the grid.
      if (columns !== size.columns || rows !== size.rows) {
        ({ columns, rows } = size);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
      gl.uniform2f(fieldOrigin, size.originX, size.originY);
      gl.uniform2f(fieldResolution, columns, rows);
      gl.uniform1f(pixelSize, scaledPixelSize);
      return true;
    },
    draw(time: number, ripples: Ripples) {
      const texels = field.update(time, ripples);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.RGBA, gl.UNSIGNED_BYTE, texels);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

export type PixelScene = NonNullable<Awaited<ReturnType<typeof createPixelScene>>>;
