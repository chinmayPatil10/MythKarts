import { WebGLRenderer } from 'three';
import { mountOrExplain, pickPixelRatio } from './platform/display';

// Placeholder entry (Task 1): proves the WebGL check; the world arrives in Task 9.
const container = document.getElementById('game')!;
mountOrExplain(container, () => {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(pickPixelRatio(window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x8fd3ff);
  renderer.clear();
  container.appendChild(renderer.domElement);
  return renderer;
});
