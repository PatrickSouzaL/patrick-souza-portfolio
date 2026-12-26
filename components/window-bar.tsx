/** A barra de uma janela, escura como o resto do site: é ela que emoldura o que vem de fora. */
export function WindowBar({ address }: { address: string }) {
  return (
    <div aria-hidden="true" className="flex items-center gap-1.5 border-b border-ink/10 bg-raised px-4 py-2">
      {[0, 1, 2].map((dot) => (
        <span key={dot} className="size-2.5 rounded-full bg-ink/22" />
      ))}
      <span className="ml-2.5 min-w-0 flex-1 truncate rounded-sm bg-obsidian-950/60 px-3 py-0.5 text-label text-mute">{address}</span>
    </div>
  );
}
