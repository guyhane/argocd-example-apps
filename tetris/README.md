# Tetris

A lightweight browser-based Tetris example app for Argo CD demos.

## Files

- `configmap.yaml`: serves the static HTML, CSS, and JavaScript through an NGINX pod.
- `deployment.yaml`: deploys a single `nginx:1.27-alpine` instance.
- `service.yaml`: exposes the web app on port 80.
- `index.html`, `styles.css`, `app.js`: source files for the game UI and logic.

## Features

- Classic falling-block gameplay with ghost piece and next-piece preview.
- Scoring, levels, line clears, and local high-score persistence.
- Keyboard controls with pause and restart support.
