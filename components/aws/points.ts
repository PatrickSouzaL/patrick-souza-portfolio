import type { Vec3 } from "@/components/field/scenes";

/**
 * Pontos da formação `cloud` que levam rótulo: zonas A e B, portão, borda da VPC, as duas sub-redes e os bancos. A altura
 * diz também em que plano cada um está (`cloudPlane`): quando a vista se abre, o rótulo vai com ele.
 */
export const cloudPoints: readonly Vec3[] = [
  [-29, 13, -20],
  [29, 13, -20],
  [0, -7, 41],
  [-62, -5.9, 34],
  [-29, -4.5, 25],
  [-44, -4.5, -23],
  [-14, 6, -13],
  [44, 6, -13],
];
