import * as T from 'three'

// All sign faces share a texture. The three signal phases occupy adjacent
// columns so cycling a light only changes its UV, never the canvas pixels.
export type Rect = [number, number, number, number]
export const signal: Rect = [6, 6, 82, 232]
export const stop: Rect = [300, 6, 232, 232]
export const parking: Rect = [560, 6, 154, 220]
export const bus: Rect = [746, 6, 154, 220]
export const crossing: Rect = [930, 6, 220, 220]
export const width = 2048
export const height = 1024

export function signAtlas() {
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  const ctx = sheet.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let phase = 0; phase < 3; phase++) {
    const x = 47 + phase * 94
    ctx.fillStyle = '#171913'
    ctx.fillRect(x - 41, 6, 82, 232)
    for (let lamp = 0; lamp < 3; lamp++) {
      const y = 46 + lamp * 76
      const on = lamp === phase
      const color = ['#ff342a', '#ffd342', '#15ff9f'][lamp]
      ctx.fillStyle = '#090b0b'
      ctx.beginPath()
      ctx.arc(x, y - 3, 34, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowColor = color
      ctx.shadowBlur = on ? 14 : 0
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 29)
      glow.addColorStop(0, on ? '#fff6ba' : '#353739')
      glow.addColorStop(0.63, on ? color : '#242527')
      glow.addColorStop(1, on ? color : '#131313')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(x, y, 29, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
    }
  }

  ctx.fillStyle = '#c42626'
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 6
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4
    ctx.lineTo(416 + 119 * Math.sin(a), 122 + 119 * Math.cos(a))
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 76px Arial, sans-serif'
  ctx.fillText('STOP', 416, 127, 191)

  function panel(x: number, symbol: string, label: string, color: string) {
    ctx.fillStyle = '#f5f5ee'
    ctx.fillRect(x, 6, 154, 220)
    ctx.fillStyle = color
    ctx.fillRect(x + 5, 11, 144, 141)
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 126px Arial, sans-serif'
    ctx.fillText(symbol, x + 77, 89, 125)
    ctx.fillStyle = color
    ctx.font = 'bold 47px Arial, sans-serif'
    ctx.fillText(label, x + 77, 193, 130)
  }
  panel(560, 'P', 'PAY HERE', '#11679b')
  panel(746, 'BUS', 'STOP', '#154985')
  ctx.fillStyle = '#dc3935'
  ctx.fillRect(751, 148, 144, 9)
  ctx.fillStyle = '#e5cc35'
  ctx.fillRect(930, 6, 220, 220)
  ctx.fillStyle = '#1c2226'
  ctx.font = 'bold 70px Arial, sans-serif'
  ctx.fillText('PED', 1040, 84, 197)
  ctx.fillText('XING', 1040, 157, 197)

  const labels = new Map<string, Rect>()
  function street(name: string): Rect {
    if (!name) return crossing
    const existing = labels.get(name)
    if (existing) return existing
    const index = labels.size
    const x = 6 + index % 5 * 408, y = 254 + Math.floor(index / 5) * 94
    const rect: Rect = [x, y, 396, 82]
    ctx.fillStyle = '#086348'
    ctx.fillRect(...rect)
    ctx.strokeStyle = '#eef6ed'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.roundRect(x + 4, y + 4, 388, 74, 7)
    ctx.stroke()
    ctx.fillStyle = '#fcfcf7'
    ctx.font = 'bold 63px Arial, sans-serif'
    ctx.fillText(name, x + 198, y + 45, 368)
    labels.set(name, rect)
    return rect
  }

  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({ map, alphaTest: 0.52, toneMapped: false })
  const clock = { value: 0 }
  material.onBeforeCompile = shader => {
    shader.uniforms.cycleTime = clock
    shader.vertexShader = 'attribute float phase; uniform float cycleTime;\n' + shader.vertexShader
      .replace('#include <uv_vertex>', `
        #include <uv_vertex>
        if(phase > 0.) {
          float t = mod(cycleTime + (phase > 1.5 ? 17. : 0.), 34.);
          float lamp = t < 13. ? 2. : (t < 16. ? 1. : 0.);
          vMapUv.x += lamp * 94. / 2048.;
        }
      `)
  }
  material.onBeforeRender = () => { clock.value = (performance.now() * 0.001) % 34 }
  return { material, street }
}
