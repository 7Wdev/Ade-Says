import { createPixelField, type Ripples } from './pixel-blast-field.ts';
import { compositeShader, createProgram } from './pixel-blast-shaders.ts';

const PIXEL_SIZE = 4;
const CELL_SIZE = 8 * PIXEL_SIZE;
const QUAD_VERTICES = new Float32Array([-1, -1, 3, -1, -1, 3]);

type RenderCanvas = HTMLCanvasElement | OffscreenCanvas;

export function getPixelContext(canvas: RenderCanvas) {
  return canvas.getContext('webgl', {
    // The page behind is black too. An opaque canvas spares the browser a full-screen blend per frame.
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
    premultipliedAlpha: true,
  }) as WebGLRenderingContext | null;
}

/** Keeps shader inputs and rendering identical on the main thread and in the worker. */
export async function createPixelScene(canvas: RenderCanvas, gl: WebGLRenderingContext) {
  const program = await createProgram(gl, compositeShader);
  const vertexBuffer = gl.createBuffer();
  const fieldTexture = gl.createTexture();

  const releaseResources = () => {
    gl.deleteBuffer(vertexBuffer);
    gl.deleteTexture(fieldTexture);
    gl.deleteProgram(program);
  };
  if (!program || !vertexBuffer || !fieldTexture) {
    releaseResources();
    return;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTICES, gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const resolution = gl.getUniformLocation(program, 'uResolution');
  const fieldOrigin = gl.getUniformLocation(program, 'uFieldOrigin');
  const fieldResolution = gl.getUniformLocation(program, 'uFieldResolution');
  const pixelSize = gl.getUniformLocation(program, 'uPixelSize');

  const field = createPixelField();
  let renderPixelSize = 0;
  let allocated = { columns: 0, rows: 0 };

  function resize(width: number, height: number, dpr: number) {
    if (canvas.width === width && canvas.height === height && renderPixelSize === PIXEL_SIZE * dpr) {
      return false;
    }
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    renderPixelSize = PIXEL_SIZE * dpr;
    field.resize(width, height, CELL_SIZE * dpr);
    const { columns, rows, originX, originY } = field.size;

    // Mobile toolbar motion can resize the canvas without changing the cell grid.
    if (allocated.columns !== columns || allocated.rows !== rows) {
      allocated = { columns, rows };
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(resolution, width, height);
    gl.uniform2f(fieldOrigin, originX, originY);
    gl.uniform2f(fieldResolution, columns, rows);
    gl.uniform1f(pixelSize, renderPixelSize);
    return true;
  }

  function draw(time: number, ripples: Ripples) {
    const { columns, rows } = allocated;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.RGBA, gl.UNSIGNED_BYTE, field.update(time, ripples));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { resize, draw, dispose: releaseResources };
}
