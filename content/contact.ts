import type { Contact } from "./schema";

export const contact = {
  email: "patricksouza2099@gmail.com",
  github: "https://github.com/PatrickSouzaL",
  linkedin: "https://www.linkedin.com/in/patrick-souza-lima-a71984244",
  /** Embaralhado por `lib/phone.ts`. Para trocar o número: `node scripts/telefone.mjs`. */
  phone: { payload: "nrafmqaksrajq" },
} as const satisfies Contact;
