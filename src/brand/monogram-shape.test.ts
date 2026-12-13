import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { monogramToShape } from "./monogram-shape";

function bounds(points: THREE.Vector2[]) {
  const box = new THREE.Box2();
  box.setFromPoints(points);
  return box;
}

describe("monogramToShape", () => {
  it("shape 3D tem exatamente um furo (bojo do R)", () => {
    expect(monogramToShape(1).holes.length).toBe(1);
  });

  it("furo fica dentro do contorno", () => {
    const shape = monogramToShape(1);
    const outer = bounds(shape.getPoints());
    expect(shape.holes).toHaveLength(1);
    const hole = bounds(shape.holes[0]!.getPoints());
    expect(hole.min.x).toBeGreaterThan(outer.min.x);
    expect(hole.min.y).toBeGreaterThan(outer.min.y);
    expect(hole.max.x).toBeLessThan(outer.max.x);
    expect(hole.max.y).toBeLessThan(outer.max.y);
  });

  it("shape é centrado e com largura = scale", () => {
    const box = bounds(monogramToShape(0.16).getPoints());
    expect(Math.abs(box.max.x - box.min.x - 0.16)).toBeLessThanOrEqual(0.005);
    const center = box.getCenter(new THREE.Vector2());
    expect(Math.abs(center.x)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(center.y)).toBeLessThanOrEqual(0.01);
  });

  it("contorno e furo têm sentidos opostos", () => {
    const shape = monogramToShape(1);
    expect(THREE.ShapeUtils.isClockWise(shape.getPoints())).not.toBe(
      THREE.ShapeUtils.isClockWise(shape.holes[0]!.getPoints()),
    );
  });
});
