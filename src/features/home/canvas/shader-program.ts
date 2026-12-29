function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;

  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** Starts to build a program. Ask `isLinked` before using it. */
export function linkProgram(gl: WebGLRenderingContext, vertexSource: string, fragmentSource: string) {
  const program = gl.createProgram();
  const shaders = [
    compileShader(gl, gl.VERTEX_SHADER, vertexSource),
    compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource),
  ];
  if (!program || shaders.includes(null)) return null;

  for (const shader of shaders) gl.attachShader(program, shader!);
  gl.linkProgram(program);
  for (const shader of shaders) gl.deleteShader(shader);
  return program;
}

export function isLinked(gl: WebGLRenderingContext, program: WebGLProgram) {
  return Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
}
