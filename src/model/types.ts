export interface Config {
  t1: number
  t2: number
}

export interface ArmParams {
  l1: number
  l2: number
}

export type ObstacleShape = 'circle' | 'square' | 'triangle'

export interface Obstacle {
  x: number
  y: number
  r: number
  shape: ObstacleShape
}

export interface Point {
  x: number
  y: number
}
