import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/card", "/provider/", "/partners/", "/privacy"],
        disallow: ["/ops", "/case/", "/pack/", "/connect", "/results", "/provider/*/report", "/api/"],
      },
    ],
  };
}
