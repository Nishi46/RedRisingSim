// Whether this browser can draw the 3D Worlds view. Checked once when the Worlds tab first mounts; a context lost later
// switches to the flat map too (WorldsStage).

export function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
