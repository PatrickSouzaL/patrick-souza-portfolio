// Gera a forma embaralhada do telefone para `content/contact.ts`. O número não é gravado em lugar nenhum.
import { createInterface } from "node:readline/promises";
import { encodePhone } from "../lib/phone.ts";

const terminal = createInterface({ input: process.stdin, output: process.stdout });
const answer = await terminal.question("Número com DDI e DDD (só fica nesta tela): ");
terminal.close();
console.log(`payload: "${encodePhone(answer.replace(/\D/g, ""))}"`);
