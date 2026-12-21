// The other real people of a shared world (src/remote.ts, docs/SHARED_WORLD.md): a look from the network is checked before it is drawn, a
// player glides between the positions the relay forwards (a little behind, so there are two to move between), is drawn only in the same
// place as this player, fades while reconnecting, and their chat line shows over them for a while.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AvatarSpec } from '@lw/content';
import { installFakeDom } from './fakeDom';
import { PLAYER_TEAL, RemotePlayers, cleanAvatarSpec } from '../src/remote';

const FALLBACK: AvatarSpec = {
  skin: '#f1c7a5',
  hair: { style: 'short', color: '#2a2a2a' },
  top: '#4f7fe8',
  bottom: '#333344',
  shoes: '#222222',
  accent: '#e5527c',
  accessories: [],
};

beforeAll(() => installFakeDom());

describe('a look sent by another player', () => {
  it('keeps every valid field', () => {
    const look = { skin: '#8d5524', hair: { style: 'bun', color: '#111111' }, top: '#ff0000', bottom: '#00ff00', shoes: '#0000ff', accent: '#123456', accessories: ['cap', 'glasses'], height: 1.1, stocky: 0.9 };
    expect(cleanAvatarSpec(look, FALLBACK)).toEqual(look);
  });

  it('falls back field by field on anything odd, and clamps the proportions', () => {
    const spec = cleanAvatarSpec(
      { skin: 'red', hair: { style: 'mohawk', color: '#abc' }, top: '#ff0000', bottom: 42, accessories: ['cap', 'jetpack', 'cap', '<img>'], height: 9, stocky: -1 },
      FALLBACK,
    );
    expect(spec.skin).toBe(FALLBACK.skin);
    expect(spec.hair).toEqual(FALLBACK.hair);
    expect(spec.top).toBe('#ff0000');
    expect(spec.bottom).toBe(FALLBACK.bottom);
    expect(spec.accessories).toEqual(['cap']);
    expect(spec.height).toBe(1.2);
    expect(spec.stocky).toBe(0.85);
  });

  it('draws the plain outfit for no look at all', () => {
    for (const v of [null, undefined, 'x', 3, []]) expect(cleanAvatarSpec(v, FALLBACK).top).toBe(FALLBACK.top);
  });
});

describe('the other players in the 3D world', () => {
  const setup = () => {
    const scene = new THREE.Scene();
    const mat = new THREE.MeshBasicMaterial();
    return { scene, players: new RemotePlayers(scene, mat, mat, FALLBACK) };
  };
  const pose = (x: number, z: number, place = 'tokyo') => ({ x, z, h: 0, m: 1, place });

  it('draws a player once a position arrives, in the same place only, with a teal name tag and ring', () => {
    const { scene, players } = setup();
    const before = scene.children.length;
    players.upsert('p1', 'Ibrahim', null);
    expect(scene.children.length).toBe(before + 1);
    players.update(0.016, 1000, 'tokyo', 1);
    expect(players.info('tokyo')[0]).toMatchObject({ pid: 'p1', name: 'Ibrahim', visible: false });

    players.pose('p1', pose(3, 4), 1000);
    players.update(0.016, 1200, 'tokyo', 1);
    expect(players.info('tokyo')[0]).toMatchObject({ visible: true, x: 3, z: 4, place: 'tokyo' });
    // this player went into a room: the friend outside is not drawn there
    players.update(0.016, 1300, 'tokyo/sento', 1);
    expect(players.info('tokyo/sento')[0].visible).toBe(false);

    const root = scene.children[scene.children.length - 1];
    const ring = root.children.find((c) => c instanceof THREE.Mesh && (c.material as THREE.MeshBasicMaterial).color?.getHexString() === PLAYER_TEAL.slice(1));
    expect(ring).toBeTruthy();
    expect(root.children.some((c) => c instanceof THREE.Sprite)).toBe(true);
  });

  it('glides between positions about a tenth of a second behind them', () => {
    const { players } = setup();
    players.upsert('p1', 'Ali', null);
    players.pose('p1', pose(0, 0), 1000);
    players.pose('p1', pose(1, 0), 1100);
    // 1160 - 110 = 1050: halfway between the two
    players.update(0.016, 1160, 'tokyo', 1);
    expect(players.info('tokyo')[0].x).toBeCloseTo(0.5, 2);
    // past the newest position: it waits there
    players.update(0.016, 1400, 'tokyo', 1);
    expect(players.info('tokyo')[0].x).toBe(1);
  });

  it('does not glide across a long jump (a door, the map)', () => {
    const { players } = setup();
    players.upsert('p1', 'Ali', null);
    players.pose('p1', pose(0, 0), 1000);
    players.pose('p1', pose(40, 0), 1100);
    players.update(0.016, 1160, 'tokyo', 1);
    expect(players.info('tokyo')[0].x).toBe(40);
  });

  it('shows a chat line for a few seconds and fades a reconnecting player', () => {
    const { scene, players } = setup();
    players.upsert('p1', 'Ali', null);
    players.pose('p1', pose(0, 0), 1000);
    players.say('p1', 'こんにちは！', 1000);
    players.update(0.016, 1100, 'tokyo', 1);
    expect(players.info('tokyo')[0].saying).toBe('こんにちは！');
    players.update(0.016, 9000, 'tokyo', 1);
    expect(players.info('tokyo')[0].saying).toBeNull();

    players.setAway('p1', true);
    players.update(0.016, 9100, 'tokyo', 1);
    expect(players.info('tokyo')[0].away).toBe(true);
    const root = scene.children[scene.children.length - 1];
    const ring = root.children.find((c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.RingGeometry) as THREE.Mesh;
    expect((ring.material as THREE.MeshBasicMaterial).opacity).toBeLessThan(0.5);
  });

  it('each player fades alone (their own ring material)', () => {
    const { scene, players } = setup();
    players.upsert('a', 'Ali', null);
    players.upsert('b', 'Ibrahim', null);
    players.pose('a', pose(0, 0), 1000);
    players.pose('b', pose(2, 0), 1000);
    players.setAway('a', true);
    players.update(0.016, 1200, 'tokyo', 1);
    const rings = scene.children
      .slice(-2)
      .map((root) => root.children.find((c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.RingGeometry) as THREE.Mesh)
      .map((m) => (m.material as THREE.MeshBasicMaterial).opacity);
    expect(rings[0]).toBeLessThan(0.5);
    expect(rings[1]).toBeGreaterThan(0.8);
  });

  it('rebuilds the avatar for a new look and takes a player away for good', () => {
    const { scene, players } = setup();
    const before = scene.children.length;
    players.upsert('p1', 'Ali', null);
    players.pose('p1', pose(5, 5), 1000);
    players.upsert('p1', 'Ali', { ...FALLBACK, top: '#ff00ff' });
    expect(scene.children.length).toBe(before + 1);
    players.update(0.016, 1200, 'tokyo', 1);
    expect(players.info('tokyo')[0]).toMatchObject({ x: 5, z: 5, visible: true });
    players.remove('p1');
    expect(scene.children.length).toBe(before);
    expect(players.info('tokyo')).toEqual([]);
    players.clear();
    players.dispose();
  });
});
