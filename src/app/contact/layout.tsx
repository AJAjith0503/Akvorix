import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact AKVORIX — Book a Free AI Automation Discovery Call",
  description:
    "Get in touch with AKVORIX to automate your workflows, build custom AI agents, or launch high-conversion web applications. Fast response within 24 hours.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    title: "Contact AKVORIX — Book a Free AI Automation Discovery Call",
    description:
      "Speak with AKVORIX AI specialists about workflow automation, custom AI agents, and business process optimization.",
    url: "https://www.akvorix.com/contact",
  },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
