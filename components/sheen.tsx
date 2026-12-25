/**
 * O brilho de uma placa que inclina: uma mancha de luz no material e o fio da aresta acendendo perto do ponteiro. Quem
 * a move é `lib/depth.ts`. Entra como último filho de quem tem `data-tilt`.
 */
export function Sheen() {
  return (
    <span aria-hidden="true" className="sheen">
      <i />
      <span className="sheen-rim">
        <i />
      </span>
    </span>
  );
}
