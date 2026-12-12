import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Search } from "lucide-react";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/animations/FadeIn";
import { CTASection } from "@/components/sections/CTASection";
import { blogPosts as posts } from "@/lib/blog";

export const metadata: Metadata = {
  title: "Blog & Insights — AI Automation Resources | AKVORIX",
  description: "Learn how to automate your business. Read our latest guides, tutorials, and case studies on AI automation, n8n, custom agents, and more.",
  alternates: {
    canonical: "/blog",
  },
};

export default function BlogPage() {
  return (
    <>
      <section className="relative overflow-hidden pt-28 sm:pt-36 md:pt-40 lg:pt-44 pb-14 md:pb-24" aria-labelledby="blog-heading">
        <div className="absolute inset-0 radial-glow-primary opacity-40" aria-hidden="true" />
        <div className="absolute inset-0 dot-pattern opacity-20" aria-hidden="true" />
        <div className="container-custom relative z-10 text-center">
          <FadeIn>
            <h1 id="blog-heading" className="font-display font-bold text-4xl md:text-5xl lg:text-6xl text-text-primary mb-8 leading-tight">
              Insights for the
              <br />
              <span className="gradient-text">automated enterprise</span>
            </h1>
            <p className="text-text-secondary text-xl max-w-2xl mx-auto leading-relaxed mb-10">
              Guides, case studies, and tutorials to help you understand what's possible with AI and automation.
            </p>
            
            {/* Search Bar Placeholder */}
            <div className="max-w-md mx-auto relative group">
               <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Search className="w-5 h-5 text-text-muted group-focus-within:text-primary transition-colors" />
               </div>
               <input 
                  type="text" 
                  placeholder="Search articles..." 
                  className="w-full bg-surface/80 border border-border rounded-full py-3.5 pl-12 pr-4 text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary/50 transition-colors shadow-lg"
               />
            </div>
          </FadeIn>
        </div>
      </section>

      <section className="section" aria-label="Blog posts">
        <div className="container-custom">
          <StaggerContainer className="grid md:grid-cols-2 lg:grid-cols-3 gap-8" staggerDelay={0.1}>
            {posts.map((post) => (
              <StaggerItem key={post.slug}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="flex flex-col glass border border-border rounded-3xl p-6 md:p-8 card-hover group h-full"
                  aria-label={`Read: ${post.title}`}
                >
                  <div className="flex items-center gap-3 mb-5">
                    <span className={`px-3 py-1 rounded-full border text-xs font-semibold ${post.categoryColor}`}>
                      {post.category}
                    </span>
                    <div className="flex items-center gap-1.5 text-text-muted text-xs">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {post.readTime}
                    </div>
                  </div>

                  <h2 className="font-display font-semibold text-text-primary text-xl mb-4 group-hover:text-primary transition-colors leading-snug">
                    {post.title}
                  </h2>
                  
                  <p className="text-text-secondary text-sm leading-relaxed mb-8 flex-1">
                     {post.excerpt}
                  </p>

                  <div className="flex items-center justify-between mt-auto pt-5 border-t border-border">
                    <span className="text-text-muted text-sm">{post.date}</span>
                    <span className="flex items-center gap-1 text-primary text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                      Read article <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerContainer>
          
          <FadeIn delay={0.3} className="text-center mt-16">
             <button className="btn-secondary px-8 py-3">Load More Articles</button>
          </FadeIn>
        </div>
      </section>

      <CTASection />
    </>
  );
}
