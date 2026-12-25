import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CasePage } from "@/components/pages/case";
import { pt } from "@/content";
import { pageMetadata } from "@/lib/metadata";

type Props = PageProps<"/cases/[slug]">;

export const dynamicParams = false;
export const generateStaticParams = () => pt.cases.map(({ slug }) => ({ slug }));

const find = async ({ params }: Props) => {
  const { slug } = await params;
  return pt.cases.find((item) => item.slug === slug) ?? notFound();
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, name, definition } = await find(props);
  return pageMetadata(pt, `/cases/${slug}`, { title: name, description: definition });
}

export default async function Page(props: Props) {
  return <CasePage t={pt} item={await find(props)} />;
}
