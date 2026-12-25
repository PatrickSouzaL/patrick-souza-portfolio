/** Põe os valores no lugar das marcas de um texto: `fill("{count} vagas", { count: 10 })`. */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (mark, key: string) => String(values[key] ?? mark));
