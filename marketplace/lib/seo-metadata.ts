import type { Metadata } from "next";

const socialImage = {
  url: "/images/qatars-local-table.webp",
  width: 1200,
  height: 630,
  alt: "A local Qatar dining table",
};

export function socialMetadata(title: string, description: string, url: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      locale: "en_QA",
      siteName: "KABHI",
      title,
      description,
      url,
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImage.url],
    },
  };
}
