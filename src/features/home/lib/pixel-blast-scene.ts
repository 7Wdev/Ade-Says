import { compositeShader, createProgram, fieldShader } from './pixel-blast-shaders.ts';

const PIXEL_SIZE = 4;
const CELL_SIZE = 8 * PIXEL_SIZE;
const QUAD_VERTICES = new Float32Array([-1, -1, 3, -1, -1, 3]);

type RenderCanvas = HTMLCanvasElement | OffscreenCanvas;

export function getPixelContext(canvas: RenderCanvas) {
  return canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
    premultipliedAlpha: true,
  }) as WebGLRenderingContext | null;
}

/** Keeps shader inputs and rendering identical on the main thread and in the worker. */
export async function createPixelScene(canvas: RenderCanvas, gl: WebGLRenderingContext) {
  const [field, composite] = await Promise.all([
    createProgram(gl, fieldShader),
    createProgram(gl, compositeShader),
  ]);
  const vertexBuffer = gl.createBuffer();
  const fieldTexture = gl.createTexture();
  const fieldTarget = gl.createFramebuffer();

  const releaseResources = () => {
    gl.deleteBuffer(vertexBuffer);
    gl.deleteTexture(fieldTexture);
    gl.deleteFramebuffer(fieldTarget);
    gl.deleteProgram(field);
    gl.deleteProgram(composite);
  };
  if (!field || !composite || !vertexBuffer || !fieldTexture || !fieldTarget) {
    releaseResources();
    return;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTICES, gl.STATIC_DRAW);
  for (const program of [field, composite]) {
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  }

  gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fieldTarget);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTexture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const fieldViewport = gl.getUniformLocation(field, 'uResolution');
  const fieldOrigin = gl.getUniformLocation(field, 'uFieldOrigin');
  const fieldCellSize = gl.getUniformLocation(field, 'uCellSize');
  const fieldTime = gl.getUniformLocation(field, 'uTime');
  const fieldClickPositions = gl.getUniformLocation(field, 'uClickPos[0]');
  const fieldClickTimes = gl.getUniformLocation(field, 'uClickTimes[0]');
  const compositeViewport = gl.getUniformLocation(composite, 'uResolution');
  const compositeOrigin = gl.getUniformLocation(composite, 'uFieldOrigin');
  const compositeFieldSize = gl.getUniformLocation(composite, 'uFieldResolution');
  const compositePixelSize = gl.getUniformLocation(composite, 'uPixelSize');

  let renderPixelSize = 0;
  let fieldWidth = 0;
  let fieldHeight = 0;

  function resize(width: number, height: number, dpr: number) {
    if (canvas.width === width && canvas.height === height && renderPixelSize === PIXEL_SIZE * dpr) {
      return false;
    }
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    renderPixelSize = PIXEL_SIZE * dpr;
    const cellSize = CELL_SIZE * dpr;
    const originX = Math.floor(-width / (2 * cellSize));
    const originY = Math.floor(-height / (2 * cellSize));
    const nextWidth = Math.floor(width / (2 * cellSize)) - originX + 1;
    const nextHeight = Math.floor(height / (2 * cellSize)) - originY + 1;

    // Mobile toolbar motion can resize the canvas without changing the cell grid.
    if (fieldWidth !== nextWidth || fieldHeight !== nextHeight) {
      fieldWidth = nextWidth;
      fieldHeight = nextHeight;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fieldWidth, fieldHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.useProgram(field);
    gl.uniform2f(fieldViewport, width, height);
    gl.uniform2f(fieldOrigin, originX, originY);
    gl.uniform1f(fieldCellSize, cellSize);
    gl.useProgram(composite);
    gl.uniform2f(compositeViewport, width, height);
    gl.uniform2f(compositeOrigin, originX, originY);
    gl.uniform2f(compositeFieldSize, fieldWidth, fieldHeight);
    gl.uniform1f(compositePixelSize, renderPixelSize);
    return true;
  }

  function draw(time: number, clicks?: { positions: Float32Array; times: Float32Array }) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fieldTarget);
    gl.viewport(0, 0, fieldWidth, fieldHeight);
    gl.useProgram(field);
    gl.uniform1f(fieldTime, time);
    if (clicks) {
      gl.uniform2fv(fieldClickPositions, clicks.positions);
      gl.uniform1fv(fieldClickTimes, clicks.times);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(composite);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { resize, draw, dispose: releaseResources };
}
