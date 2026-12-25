import { Icon } from "@/components/icon";
import { WindowBar } from "@/components/window-bar";
import type { Ui } from "@/content/dictionary";
import type { DemoJob } from "@/content/trampo-demo";
import { fill } from "@/lib/fill";
import { jobBlocks } from "./fact-wires";

function Block({ text, fact, trap }: { text: string; fact: boolean; trap: string }) {
  if (!fact) {
    return (
      <div className="rounded-md border border-amber/50 px-3.5 py-3">
        <p className="flex items-center gap-2 font-semibold text-amber">
          <Icon name="alert" /> {trap}
        </p>
        <p className="mt-1.5">
          <mark className="bg-transparent text-ink">{text}</mark>
        </p>
      </div>
    );
  }
  const [first, ...items] = text.split("\n- ");
  if (items.length === 0) {
    return (
      <p data-fact="" className="whitespace-pre-line">
        {text}
      </p>
    );
  }
  return (
    <div data-fact="">
      <p className="font-semibold text-ink">{first}</p>
      <ul className="list-disc pl-5 marker:text-mute">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** Uma página de vaga qualquer, com o mesmo texto que passou pelo código do produto. */
export function JobPage({ text, job }: { text: Ui["demo"]; job: DemoJob }) {
  return (
    <article className="job-window panel overflow-hidden" aria-label={fill(text.page, { title: job.title })}>
      <WindowBar address="vagas.example.com" />
      <div key={job.id} className="enter space-y-(--step) px-5 py-(--pad) text-base leading-normal text-soft">
        <p className="text-[1.1875rem] leading-snug font-semibold text-ink">{job.title}</p>
        {jobBlocks(job).map((block) => (
          <Block key={block.text} {...block} trap={text.trap} />
        ))}
      </div>
    </article>
  );
}
