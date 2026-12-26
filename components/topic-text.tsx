/** Os parágrafos de um assunto: frases curtas, com ar entre elas. */
export function TopicText({ items }: { items: readonly string[] }) {
  return (
    <div className="space-y-3 pb-5 text-soft lg:pb-0 lg:text-base lg:leading-relaxed">
      {items.map((text) => (
        <p key={text} className="prose-line">
          {text}
        </p>
      ))}
    </div>
  );
}
