import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Calendar, Clock } from "lucide-react";
import { FadeIn } from "@/components/animations/FadeIn";
import { CTASection } from "@/components/sections/CTASection";
import { blogPosts, getBlogPost } from "@/lib/blog";

interface Props {
  params: { slug: string };
}

export async function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getBlogPost(params.slug);
  if (!post) return { title: "Article Not Found" };

  return {
    title: `${post.title} | AKVORIX Blog`,
    description: post.excerpt,
    alternates: {
      canonical: `/blog/${post.slug}`,
    },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      url: `https://www.akvorix.com/blog/${post.slug}`,
      publishedTime: post.isoDate,
    },
  };
}

export default function BlogPostPage({ params }: Props) {
  const post = getBlogPost(params.slug);
  if (!post) notFound();

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.isoDate,
    author: {
      "@type": "Organization",
      name: "AKVORIX",
      url: "https://www.akvorix.com",
    },
    publisher: {
      "@type": "Organization",
      name: "AKVORIX",
      url: "https://www.akvorix.com",
      logo: {
        "@type": "ImageObject",
        url: "https://www.akvorix.com/icon.png",
      },
    },
    mainEntityOfPage: `https://www.akvorix.com/blog/${post.slug}`,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.akvorix.com/" },
      { "@type": "ListItem", position: 2, name: "Blog", item: "https://www.akvorix.com/blog" },
      { "@type": "ListItem", position: 3, name: post.title, item: `https://www.akvorix.com/blog/${post.slug}` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <article className="relative overflow-hidden pt-28 sm:pt-36 pb-16 md:pb-24">
        <div className="absolute inset-0 radial-glow-primary opacity-30" aria-hidden="true" />
        <div className="container-custom relative z-10 max-w-4xl">
          <FadeIn>
            <nav aria-label="Breadcrumb" className="mb-8">
              <ol className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
                <li>
                  <Link href="/" className="hover:text-text-primary transition-colors">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link href="/blog" className="hover:text-text-primary transition-colors">
                    Blog
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li className="text-text-secondary truncate max-w-[260px] sm:max-w-md">
                  {post.title}
                </li>
              </ol>
            </nav>

            <div className="flex flex-wrap items-center gap-3 mb-6">
              <span className={`px-3 py-1 rounded-full border text-xs font-semibold ${post.categoryColor}`}>
                {post.category}
              </span>
              <span className="flex items-center gap-1.5 text-text-muted text-xs">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                {post.date}
              </span>
              <span className="flex items-center gap-1.5 text-text-muted text-xs">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {post.readTime}
              </span>
            </div>

            <h1 className="font-display font-bold text-3xl sm:text-4xl md:text-5xl text-text-primary leading-tight mb-6">
              {post.title}
            </h1>

            <p className="text-text-secondary text-lg sm:text-xl leading-relaxed mb-10 pb-10 border-b border-border">
              {post.excerpt}
            </p>
          </FadeIn>

          <div className="space-y-10">
            {post.sections.map((section, idx) => (
              <FadeIn key={section.heading} delay={idx * 0.05}>
                <section>
                  <h2 className="font-display font-bold text-2xl sm:text-3xl text-text-primary mb-4">
                    {section.heading}
                  </h2>
                  <div className="space-y-4">
                    {section.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="text-text-secondary text-base sm:text-lg leading-relaxed">
                        {p}
                      </p>
                    ))}
                  </div>
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="mt-4 space-y-2.5 pl-5 list-disc text-text-secondary text-base">
                      {section.bullets.map((b, bIdx) => (
                        <li key={bIdx} className="leading-relaxed">
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </FadeIn>
            ))}
          </div>

          <FadeIn delay={0.15}>
            <div className="mt-14 pt-8 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <Link
                href="/blog"
                className="inline-flex items-center gap-2 text-sm font-medium text-text-muted hover:text-text-primary transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to all articles
              </Link>

              {post.relatedService && (
                <Link
                  href={post.relatedService.href}
                  className="btn-primary text-sm"
                >
                  {post.relatedService.label}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </FadeIn>
        </div>
      </article>

      <CTASection />
    </>
  );
}
