/*
 * O aparelho na mão como controle, só nas cenas em que inclinar mostra o que a tela parada não mostra: o grafo da stack,
 * a nuvem e o relevo do contato. A pessoa liga uma vez, em qualquer uma delas, e vale para as outras. Desligado, nada
 * falta: quem move essas cenas é a rolagem.
 */

/** Quanto o aparelho virou desde a posição em que a pessoa o segura, de -1 a 1 nos dois eixos. */
export const lean = { x: 0, y: 0 };

/** `none` é o aparelho sem sensor, ou a permissão negada. */
export type SensorState = "off" | "on" | "none";

/** Quanto o aparelho precisa virar, em graus, para a cena chegar ao fim do curso. */
const TURN = 20;
/** Em quantos segundos a posição em que a pessoa segura o aparelho vira o novo zero. */
const REST = 5;
/** Se o sensor não disser nada neste tempo, em milissegundos, o aparelho não tem um. */
const SILENCE = 1200;

const clamp = (value: number) => Math.min(Math.max(value, -1), 1);

let state: SensorState = "off";
/** Quantas cenas da página usam o sensor. */
let scenes = 0;
const listeners = new Set<() => void>();
const zero = { x: NaN, y: NaN, at: 0 };

function change(next: SensorState) {
  state = next;
  hear();
  for (const listener of listeners) listener();
}

/** O aparelho só é ouvido com a pessoa querendo e com uma cena que o use na página. */
function hear() {
  removeEventListener("deviceorientation", feel);
  zero.x = zero.y = NaN;
  if (state === "on" && scenes > 0) addEventListener("deviceorientation", feel);
  else lean.x = lean.y = 0;
}

/** Uma cena que usa o sensor entrou na página. Devolve como sair: sem nenhuma ele descansa, e a escolha fica guardada. */
export function needSensor() {
  scenes += 1;
  if (scenes === 1) hear();
  return () => {
    scenes -= 1;
    if (scenes === 0) hear();
  };
}

export const sensorState = () => state;

export function onSensor(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function feel({ beta, gamma }: DeviceOrientationEvent) {
  if (beta === null || gamma === null) return;
  // Os eixos do sensor são os do aparelho em pé. Deitado, eles trocam de papel.
  const angle = screen.orientation?.angle ?? 0;
  const [x, y] = angle === 90 ? [beta, -gamma] : angle === 270 ? [-beta, gamma] : angle === 180 ? [-gamma, -beta] : [gamma, beta];
  const now = performance.now();
  if (Number.isNaN(zero.x)) [zero.x, zero.y] = [x, y];
  // O zero acompanha a mão bem devagar: quem deita no sofá não fica com a cena torta.
  const share = 1 - Math.exp(-Math.min((now - zero.at) / 1000, 0.2) / REST);
  zero.at = now;
  zero.x += (x - zero.x) * share;
  zero.y += (y - zero.y) * share;
  lean.x = clamp((x - zero.x) / TURN);
  lean.y = clamp((y - zero.y) / TURN);
}

interface AskingSensor {
  requestPermission?: () => Promise<PermissionState>;
}

/** Existe sensor para pedir? Só por conexão segura, e nem todo aparelho tem. */
export const hasSensor = () => "DeviceOrientationEvent" in window;

/** O sistema só pergunta uma vez, e só a partir de um toque da pessoa. */
async function allowed() {
  const { requestPermission } = DeviceOrientationEvent as unknown as AskingSensor;
  try {
    return !requestPermission || (await requestPermission.call(DeviceOrientationEvent)) === "granted";
  } catch {
    return false;
  }
}

/** Espera a primeira leitura de verdade. Há navegador que tem o evento e nunca o dispara. */
const answers = () =>
  new Promise<boolean>((resolve) => {
    const end = (works: boolean) => {
      clearTimeout(timer);
      removeEventListener("deviceorientation", hear);
      resolve(works);
    };
    const hear = ({ beta }: DeviceOrientationEvent) => beta !== null && end(true);
    const timer = setTimeout(() => end(false), SILENCE);
    addEventListener("deviceorientation", hear);
  });

/** Liga o aparelho como controle, em resposta a um toque. Devolve se deu certo. */
export async function followDevice() {
  const works = hasSensor() && (await allowed()) && (await answers());
  change(works ? "on" : "none");
  return works;
}

export const releaseDevice = () => change("off");
