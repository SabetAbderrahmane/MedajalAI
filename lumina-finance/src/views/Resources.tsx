import React, { useState, useEffect } from "react";
import { ViewTransition } from "../components/ViewTransition";
import { ExternalLink, BookOpen, Video, PlayCircle, FileText, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

interface Resource {
  id: string;
  title: string;
  type: "article" | "video" | "guide";
  category: string;
  readTime: string;
}

const RESOURCES: Resource[] = [
  { id: "1", title: "How to Build an Emergency Fund", type: "guide", category: "Savings", readTime: "5 min read" },
  { id: "2", title: "Understanding Compound Interest", type: "article", category: "Investing", readTime: "4 min read" },
  { id: "3", title: "Budgeting 101: The 50/30/20 Rule", type: "video", category: "Budgeting", readTime: "8 min watch" },
  { id: "4", title: "Strategies for Paying Off Debt", type: "guide", category: "Debt", readTime: "10 min read" },
  { id: "5", title: "First-Time Home Buyer Tips", type: "article", category: "Real Estate", readTime: "6 min read" },
  { id: "6", title: "Index Funds Explained", type: "video", category: "Investing", readTime: "12 min watch" },
];

export default function Resources() {
  const [activeCategory, setActiveCategory] = useState<string>("All");
  
  const categories = ["All", "Savings", "Investing", "Budgeting", "Debt", "Real Estate"];
  
  const filteredResources = activeCategory === "All" 
    ? RESOURCES 
    : RESOURCES.filter(r => r.category === activeCategory);

  return (
    <ViewTransition className="flex-1 flex flex-col overflow-hidden h-full">
      <header className="h-16 border-b border-[#27272A] px-8 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2 text-sm text-[#A1A1AA]">
          <span>Workspace</span>
          <span className="text-[#3F3F46]">/</span>
          <span className="text-white">Resources</span>
        </div>
      </header>

      <div className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold text-white mb-2">Financial Resources</h1>
            <p className="text-[#A1A1AA] text-sm">Expand your financial knowledge with our curated guides and articles.</p>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setActiveCategory(category)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors",
                  activeCategory === category
                    ? "bg-blue-600 text-white"
                    : "bg-[#18181B] text-[#A1A1AA] hover:bg-[#27272A] hover:text-white border border-[#27272A]"
                )}
              >
                {category}
              </button>
            ))}
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredResources.map((resource) => (
              <div 
                key={resource.id} 
                className="bg-[#18181B] rounded-xl border border-[#27272A] p-5 hover:border-[#3F3F46] transition-all group flex flex-col cursor-pointer"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="w-10 h-10 rounded-lg bg-[#27272A] flex items-center justify-center text-blue-400">
                    {resource.type === "article" && <FileText className="w-5 h-5" />}
                    {resource.type === "video" && <PlayCircle className="w-5 h-5" />}
                    {resource.type === "guide" && <BookOpen className="w-5 h-5" />}
                  </div>
                  <span className="text-[10px] font-medium px-2 py-1 bg-[#27272A] text-[#A1A1AA] rounded-md uppercase tracking-wider">
                    {resource.category}
                  </span>
                </div>
                
                <h3 className="text-white font-medium mb-2 group-hover:text-blue-400 transition-colors line-clamp-2">
                  {resource.title}
                </h3>
                
                <div className="mt-auto pt-4 flex items-center justify-between text-xs text-[#71717A]">
                  <span className="flex items-center gap-1.5">
                    {resource.readTime}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-blue-400" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ViewTransition>
  );
}
