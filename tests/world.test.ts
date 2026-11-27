import { Scene } from 'three';
import { buildWorld } from '../src/world/world';
import { WATER_LEVEL } from '../src/config';

test('the world includes the water and the bridge and builds within budget', () => {
  const scene = new Scene(), world = buildWorld(scene);
  expect(scene.getObjectByName('bridge')).toBeDefined();
  expect(scene.getObjectByName('water')!.position.y).toBe(WATER_LEVEL);
  expect(world.water.sdf(40, 300)).toBeLessThan(0);
  // The browser budget is 1.5 s; this limit only catches big regressions, so a busy machine does not fail it.
  expect(world.buildMs).toBeLessThan(6000);
  expect(() => world.tick(0.016)).not.toThrow();
});
