import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StayDossierClient } from "@/components/StayDossierClient";
import { getStayBySlug, STAYS } from "@/data/stays";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return STAYS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const stay = getStayBySlug(slug);
  if (!stay) notFound();
  const title = `${stay.name}, ${stay.region}`;
  const tour = stay.model3d.photoOnly ? "Explore three illustrated views" : `Tour the estate and ${stay.signatureSuite.name} in 3D`;
  const description = `${stay.subtitle}. ${tour} and estimate rates for your dates.`;
  const url = `/stay/${slug}`;
  const images = stay.photos.map(({ url, alt }) => ({ url, alt }));
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: "article", siteName: "StayKhas", title, description, images, url },
    twitter: { card: "summary_large_image", title, description, images: images.slice(0, 1) },
  };
}

export default async function StayPage({ params }: Props) {
  const { slug } = await params;
  if (!getStayBySlug(slug)) notFound();
  return <StayDossierClient key={slug} slug={slug} />;
}
