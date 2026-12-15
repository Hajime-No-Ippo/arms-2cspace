/** Rasterizes a 0/1 grid into an offscreen canvas: opaque `rgb` where 1, fully transparent where 0. */
export function rasterizeGrid(grid: Uint8Array, resolution: number, rgb: [number, number, number]): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = resolution
  canvas.height = resolution
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(resolution, resolution)
  const [r, g, b] = rgb
  for (let i = 0; i < grid.length; i++) {
    const idx = i * 4
    if (grid[i]) {
      img.data[idx] = r
      img.data[idx + 1] = g
      img.data[idx + 2] = b
      img.data[idx + 3] = 255
    } else {
      img.data[idx + 3] = 0
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

function hatchTile(color: string): HTMLCanvasElement {
  const tile = document.createElement('canvas')
  tile.width = 8
  tile.height = 8
  const ctx = tile.getContext('2d')!
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-2, 2)
  ctx.lineTo(2, -2)
  ctx.moveTo(0, 8)
  ctx.lineTo(8, 0)
  ctx.moveTo(6, 10)
  ctx.lineTo(10, 6)
  ctx.stroke()
  return tile
}

/** Renders `grid` as a 45°-hatched texture in `color`, clipped to the grid's own shape. */
export function rasterizeGridHatched(grid: Uint8Array, resolution: number, color: string): HTMLCanvasElement {
  const shape = rasterizeGrid(grid, resolution, [0, 0, 0])
  const out = document.createElement('canvas')
  out.width = resolution
  out.height = resolution
  const ctx = out.getContext('2d')!
  const pattern = ctx.createPattern(hatchTile(color), 'repeat')!
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, resolution, resolution)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(shape, 0, 0)
  return out
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
