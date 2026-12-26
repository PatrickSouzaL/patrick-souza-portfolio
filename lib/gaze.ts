import { onFrame } from "./frame";
import { FINE } from "./use-media";

/**
 * Para onde a cena se inclina, de -1 a 1 nos dois eixos, contando do meio da tela para a direita e para baixo. É um
 * lugar só para a página inteira. No computador é o mouse. No celular é o dedo; o aparelho na mão, se a pessoa deixar;
 * e, sem ninguém mexendo, um vaivém lento.
 */
export const gaze = { x: 0, y: 0 };

/** Quanto o aparelho precisa virar, em graus, para a cena chegar ao fim do curso. */
const TURN = 20;
/** Em quantos segundos a posição em que a pessoa segura o aparelho vira o novo zero. */
const REST = 5;
/** Quanto a cena espera depois de o dedo sair, em segundos, antes de voltar ao vaivém. */
const LINGER = 0.8;
/** Se o sensor não disser nada neste tempo, em milissegundos, o aparelho não tem um. */
const SILENCE = 1200;

const clamp = (value: number) => Math.min(Math.max(value, -1), 1);

const finger = { x: 0, y: 0, down: false, left: LINGER };
const device = { on: false, x: 0, y: 0, restX: NaN, restY: NaN, at: 0 };

function feel({ beta, gamma }: DeviceOrientationEvent) {
  if (beta === null || gamma === null) return;
  // Os eixos do sensor são os do aparelho em pé. Deitado, eles trocam de papel.
  const angle = screen.orientation?.angle ?? 0;
  const [x, y] = angle === 90 ? [beta, -gamma] : angle === 270 ? [-beta, gamma] : angle === 180 ? [-gamma, -beta] : [gamma, beta];
  const now = performance.now();
  if (Number.isNaN(device.restX)) [device.restX, device.restY] = [x, y];
  // O zero acompanha a mão bem devagar: quem deita no sofá não fica com a cena torta.
  const share = 1 - Math.exp(-Math.min((now - device.at) / 1000, 0.2) / REST);
  device.at = now;
  device.restX += (x - device.restX) * share;
  device.restY += (y - device.restY) * share;
  device.x = clamp((x - device.restX) / TURN);
  device.y = clamp((y - device.restY) / TURN);
}

interface AskingSensor {
  requestPermission?: () => Promise<PermissionState>;
}

/** Existe sensor para pedir? Só por conexão segura, e nem todo aparelho tem. */
export const hasSensor = () => "DeviceOrientationEvent" in window;

/**
 * Liga o aparelho como controle. Só é chamada pelo clique da pessoa, e no iPhone o próprio sistema ainda pergunta.
 * Devolve se deu certo: sem sensor, ou sem permissão, continua valendo o vaivém.
 */
export async function followDevice() {
  if (!hasSensor()) return false;
  const { requestPermission } = DeviceOrientationEvent as unknown as AskingSensor;
  try {
    if (requestPermission && (await requestPermission.call(DeviceOrientationEvent)) !== "granted") return false;
  } catch {
    return false;
  }
  device.restX = device.restY = NaN;
  addEventListener("deviceorientation", feel);
  const woke = await new Promise<boolean>((resolve) => {
    const answer = (event: DeviceOrientationEvent) => {
      if (event.beta === null) return;
      clearTimeout(timer);
      removeEventListener("deviceorientation", answer);
      resolve(true);
    };
    const timer = setTimeout(() => {
      removeEventListener("deviceorientation", answer);
      resolve(false);
    }, SILENCE);
    addEventListener("deviceorientation", answer);
  });
  device.on = woke;
  if (!woke) removeEventListener("deviceorientation", feel);
  return woke;
}

export function releaseDevice() {
  device.on = false;
  removeEventListener("deviceorientation", feel);
}

/** Um passeio que não se repete à vista: duas voltas de tamanhos diferentes em cada eixo. */
const drift = (seconds: number) => ({
  x: Math.sin(seconds * 0.52) * 0.62 + Math.sin(seconds * 0.19 + 1.1) * 0.24,
  y: Math.sin(seconds * 0.37 + 0.8) * 0.5 + Math.sin(seconds * 0.23) * 0.2,
});

/** Começa a seguir a pessoa. `onMove` avisa que há o que acompanhar. Devolve como parar. */
export function watchGaze(onMove: () => void) {
  const ended = new AbortController();
  const listen = { signal: ended.signal, passive: true } as const;
  if (matchMedia(FINE).matches) {
    addEventListener(
      "pointermove",
      ({ clientX, clientY, pointerType }) => {
        if (pointerType === "touch") return;
        gaze.x = clamp((clientX / innerWidth) * 2 - 1);
        gaze.y = clamp((clientY / innerHeight) * 2 - 1);
        onMove();
      },
      listen,
    );
    document.documentElement.addEventListener(
      "pointerleave",
      () => {
        gaze.x = gaze.y = 0;
        onMove();
      },
      listen,
    );
    return () => {
      ended.abort();
      gaze.x = gaze.y = 0;
    };
  }

  const touch = ({ touches: [first] }: TouchEvent) => {
    if (!first) return;
    finger.down = true;
    finger.x = clamp((first.clientX / innerWidth) * 2 - 1);
    finger.y = clamp((first.clientY / innerHeight) * 2 - 1);
  };
  const lift = () => (finger.down = false);
  addEventListener("touchstart", touch, listen);
  addEventListener("touchmove", touch, listen);
  addEventListener("touchend", lift, listen);
  addEventListener("touchcancel", lift, listen);
  let last = 0;
  let clock = 0;
  const stop = onFrame((now) => {
    const seconds = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    clock += seconds;
    finger.left = finger.down ? 0 : finger.left + seconds;
    const held = finger.left < LINGER;
    const goal = held ? finger : device.on ? device : drift(clock);
    const share = 1 - Math.exp(-seconds * (held ? 7 : device.on ? 9 : 1.6));
    gaze.x += (goal.x - gaze.x) * share;
    gaze.y += (goal.y - gaze.y) * share;
    onMove();
  }, true);
  return () => {
    ended.abort();
    stop();
    gaze.x = gaze.y = 0;
  };
}
