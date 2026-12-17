import { useMemo, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowUp, Printer, Search, X } from 'lucide-react';

import readmeMd from '../README.md?raw';
import masterFrameworkMd from '../docs/governance/TAMS_MASTER_FRAMEWORK_v2.3.md?raw';
import decisionLogMd from '../docs/governance/TAMS_DECISION_LOG_v2.3.md?raw';
import changelogMd from '../docs/governance/TAMS_CHANGELOG_v2.3.md?raw';

type DocId = 'overview' | 'framework' | 'decisions' | 'changelog';

interface GovernanceDocument {
  id: DocId;
  navLabel: string;
  title: string;
  path: string;
  category: string;
  content: string;
}

interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

const DOCUMENTS: GovernanceDocument[] = [
  {
    id: 'overview',
    navLabel: 'Overview',
    title: 'Repository Overview',
    path: 'README.md',
    category: 'Project Baseline',
    content: readmeMd,
  },
  {
    id: 'framework',
    navLabel: 'Master Framework',
    title: 'TAMS Master Framework v2.3',
    path: 'docs/governance/TAMS_MASTER_FRAMEWORK_v2.3.md',
    category: 'Governance Architecture',
    content: masterFrameworkMd,
  },
  {
    id: 'decisions',
    navLabel: 'Decision Log',
    title: 'TAMS Decision Log v2.3',
    path: 'docs/governance/TAMS_DECISION_LOG_v2.3.md',
    category: 'Architectural Decisions',
    content: decisionLogMd,
  },
  {
    id: 'changelog',
    navLabel: 'Changelog',
    title: 'TAMS Changelog v2.3',
    path: 'docs/governance/TAMS_CHANGELOG_v2.3.md',
    category: 'Revision History',
    content: changelogMd,
  },
];

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function extractPlainText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractPlainText).join('');
  }
  if (node && typeof node === 'object' && 'props' in node) {
    const element = node as { props?: { children?: ReactNode } };
    return extractPlainText(element.props?.children);
  }
  return '';
}

function extractHeadings(markdown: string): TocHeading[] {
  const lines = markdown.split('\n');
  const headings: TocHeading[] = [];
  let inCodeBlock = false;
  const seen = new Map<string, number>();

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = /^(#{2,3})\s+(.+)$/.exec(line.trim());
    if (!match) continue;

    const level = match[1].length as 2 | 3;
    const rawText = match[2].replace(/\s+#+\s*$/, '').trim();
    const baseId = slugifyHeading(rawText);
    const count = seen.get(baseId) ?? 0;
    seen.set(baseId, count + 1);
    const id = count === 0 ? baseId : `${baseId}-${count}`;

    headings.push({ id, text: rawText, level });
  }

  return headings;
}

export default function App() {
  const [activeDocId, setActiveDocId] = useState<DocId>('overview');
  const [tocQuery, setTocQuery] = useState('');

  const activeDoc = useMemo(
    () => DOCUMENTS.find((doc) => doc.id === activeDocId) ?? DOCUMENTS[0],
    [activeDocId]
  );

  const headings = useMemo(
    () => extractHeadings(activeDoc.content),
    [activeDoc.content]
  );

  const filteredHeadings = useMemo(() => {
    const query = tocQuery.trim().toLowerCase();
    if (!query) return headings;
    return headings.filter((item) => item.text.toLowerCase().includes(query));
  }, [headings, tocQuery]);

  const wordCount = useMemo(() => {
    return activeDoc.content
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }, [activeDoc.content]);

  const handleSelectDoc = (id: DocId) => {
    setActiveDocId(id);
    setTocQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleScrollToHeading = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const headingSlugCounter = new Map<string, number>();
  const resolveHeadingId = (children: ReactNode) => {
    const base = slugifyHeading(extractPlainText(children));
    const count = headingSlugCounter.get(base) ?? 0;
    headingSlugCounter.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1C1917] flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-xs border-b border-[#E7E2D8]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleSelectDoc('overview')}
            className="font-serif text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A]"
          >
            TAMS
          </button>

          <nav
            aria-label="Governance documents"
            className="hidden md:flex items-center gap-7"
          >
            {DOCUMENTS.map((doc) => {
              const isActive = doc.id === activeDoc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleSelectDoc(doc.id)}
                  className={`py-5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                    isActive
                      ? 'border-[#1E3A8A] text-[#1C1917]'
                      : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {doc.navLabel}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172D6B] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print Document</span>
            </button>
          </div>
        </div>

        {/* Mobile Document Switcher */}
        <div className="md:hidden border-t border-[#E7E2D8] px-6 py-2 overflow-x-auto">
          <div className="flex items-center gap-5">
            {DOCUMENTS.map((doc) => {
              const isActive = doc.id === activeDoc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleSelectDoc(doc.id)}
                  className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#1E3A8A] text-[#1C1917]'
                      : 'border-transparent text-[#57534E]'
                  }`}
                >
                  {doc.navLabel}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Editorial Two-Column Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-10 lg:py-14">
        {/* Phase Notice Strip */}
        <div className="pb-8 mb-10 border-b border-[#E7E2D8] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
              <span>{activeDoc.category}</span>
              <span aria-hidden="true">·</span>
              <span>Baseline v2.3</span>
              <span aria-hidden="true">·</span>
              <span>Phase 0 — Pending Technical Validation</span>
            </div>
            <p className="text-sm text-[#44403C] leading-relaxed">
              Workspace ini menampilkan dokumen tata kelola resmi repositori TAMS secara read-only agar server pengembangan berjalan tanpa error sebelum implementasi modul aplikasi dimulai.
            </p>
          </div>
          <div className="text-xs font-mono text-[#57534E] tabular-nums shrink-0">
            {activeDoc.path}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Primary Reading Column */}
          <article className="lg:col-span-8 min-w-0">
            <div className="bg-white border border-[#E7E2D8] rounded-lg px-6 py-8 sm:px-10 sm:py-12">
              <div className="doc-prose max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h2: ({ children, ...props }) => (
                      <h2 id={resolveHeadingId(children)} {...props}>
                        {children}
                      </h2>
                    ),
                    h3: ({ children, ...props }) => (
                      <h3 id={resolveHeadingId(children)} {...props}>
                        {children}
                      </h3>
                    ),
                    table: ({ children, ...props }) => (
                      <div className="overflow-x-auto my-6">
                        <table {...props}>{children}</table>
                      </div>
                    ),
                  }}
                >
                  {activeDoc.content}
                </ReactMarkdown>
              </div>
            </div>
          </article>

          {/* Right Archival Index & Metadata Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-8">
            {/* Document Metadata Grid */}
            <section aria-label="Document metadata" className="pb-6 border-b border-[#E7E2D8]">
              <h2 className="font-serif text-base font-medium text-[#1C1917] mb-4">
                Document Details
              </h2>
              <dl className="divide-y divide-[#EBE6DF] text-sm">
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-[#57534E]">Document</dt>
                  <dd className="font-medium text-[#1C1917] text-right">
                    {activeDoc.navLabel}
                  </dd>
                </div>
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-[#57534E]">Baseline</dt>
                  <dd className="font-mono text-xs text-[#1C1917] tabular-nums">
                    v2.3
                  </dd>
                </div>
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-[#57534E]">Sections</dt>
                  <dd className="font-mono text-xs text-[#1C1917] tabular-nums">
                    {headings.length}
                  </dd>
                </div>
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-[#57534E]">Word Count</dt>
                  <dd className="font-mono text-xs text-[#1C1917] tabular-nums">
                    {wordCount.toLocaleString('en-US')}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Section Index & Filter */}
            <section aria-label="Section index" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-base font-medium text-[#1C1917]">
                  Section Index
                </h2>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Top</span>
                </button>
              </div>

              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={tocQuery}
                  onChange={(event) => setTocQuery(event.target.value)}
                  placeholder="Filter headings..."
                  aria-label="Filter headings"
                  className="w-full pl-9 pr-9 py-2 text-sm bg-white border border-[#DDD6C9] rounded-md text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#1E3A8A]"
                />
                {tocQuery && (
                  <button
                    type="button"
                    onClick={() => setTocQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="max-h-[52vh] overflow-y-auto pr-1">
                {filteredHeadings.length === 0 ? (
                  <p className="text-sm text-[#78716C] py-3">
                    No matching sections found.
                  </p>
                ) : (
                  <ol className="space-y-1">
                    {filteredHeadings.map((heading, index) => (
                      <li key={heading.id}>
                        <button
                          type="button"
                          onClick={() => handleScrollToHeading(heading.id)}
                          className={`w-full text-left py-1.5 px-2 rounded-md text-sm transition-colors duration-150 hover:bg-[#F2EEE6] text-[#44403C] hover:text-[#1C1917] cursor-pointer flex items-baseline gap-2.5 ${
                            heading.level === 3 ? 'pl-6 text-xs text-[#57534E]' : ''
                          }`}
                        >
                          {heading.level === 2 && (
                            <span className="font-mono text-[11px] text-[#78716C] tabular-nums shrink-0">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                          )}
                          <span className="leading-snug">{heading.text}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E7E2D8] mt-12">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#57534E]">
          <span>TAMS — Teacher Administration Management System</span>
          <span>Governance Archive · Framework Baseline v2.3</span>
        </div>
      </footer>
    </div>
  );
}
