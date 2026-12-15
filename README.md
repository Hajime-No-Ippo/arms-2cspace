# 2R Arm → Configuration Space

An interactive visualization of a planar 2-link (2R) robot arm and its configuration space (C-space). Drag the arm or its joint-angle sliders and watch the corresponding point move live in C-space; add, move, resize or delete circular/square/triangular obstacles and see the free/colliding regions update in real time.

## Features

- Linked workspace (x, y) and configuration space (θ₁, θ₂) views, updated live
- Add, select, drag, resize and delete obstacles (circle, square, triangle)
- Copy/paste an obstacle with Ctrl/Cmd+C and Ctrl/Cmd+V
- Adjustable anti-collision clearance margin, visualized around arm and obstacles
- Step-by-step forward-kinematics breakdown with KaTeX-rendered formulas
- Day/night theme toggle (overrides system preference, persists across reloads)

## Running locally

```bash
npm install
npm run dev       # start the Vite dev server
npm run build     # type-check and produce a production build in dist/
npm run lint      # run ESLint
```

## Running with Docker

```bash
docker compose up -d --build
```

Serves the production build on [http://localhost:8080](http://localhost:8080).
