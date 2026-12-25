import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CasePage } from "@/components/pages/case";
import { en } from "@/content/en";
import { pageMetadata } from "@/lib/metadata";

type Props = PageProps<"/en/cases/[slug]">;

export const dynamicParams = false;
export const generateStaticParams = () => en.cases.map(({ slug }) => ({ slug }));

const find = async ({ params }: Props) => {
  const { slug } = await params;
  return en.cases.find((item) => item.slug === slug) ?? notFound();
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, name, definition } = await find(props);
  return pageMetadata(en, `/cases/${slug}`, { title: name, description: definition });
}

export default async function Page(props: Props) {
  return <CasePage t={en} item={await find(props)} />;
}
