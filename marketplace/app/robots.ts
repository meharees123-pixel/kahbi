import type { MetadataRoute } from "next";
import { sitePath } from "@/lib/site-config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: sitePath("/sitemap.xml"),
  };
}
