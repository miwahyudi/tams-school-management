import { useMemo, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowUp, Search, X } from 'lucide-react';

export interface MarkdownDocItem {
  id: string;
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

interface GovernanceViewerProps {
  documents: MarkdownDocItem[];
  initialDocId?: string;
}

export function GovernanceViewer({ documents, initialDocId }: GovernanceViewerProps) {
  const [activeDocId, setActiveDocId] = useState<string>(initialDocId ?? documents[0].id);
  const [tocQuery, setTocQuery] = useState('');

  const activeDoc = useMemo(
    () => documents.find((doc) => doc.id === activeDocId) ?? documents[0],
    [activeDocId, documents]
  );

  const headings = useMemo(() => extractHeadings(activeDoc.content), [activeDoc.content]);

  const filteredHeadings = useMemo(() => {
    const q = tocQuery.trim().toLowerCase();
    if (!q) return headings;
    return headings.filter((item) => item.text.toLowerCase().includes(q));
  }, [headings, tocQuery]);

  const wordCount = useMemo(
    () => activeDoc.content.trim().split(/\s+/).filter(Boolean).length,
    [activeDoc.content]
  );

  const headingSlugCounter = new Map<string, number>();
  const resolveHeadingId = (children: ReactNode) => {
    const base = slugifyHeading(extractPlainText(children));
    const count = headingSlugCounter.get(base) ?? 0;
    headingSlugCounter.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  return (
    <div className="space-y-8">
      {documents.length > 1 && (
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EEE6] rounded-lg w-fit">
          {documents.map((doc) => {
            const selected = doc.id === activeDoc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setActiveDocId(doc.id);
                  setTocQuery('');
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {doc.navLabel}
              </button>
            );
          })}
        </div>
      )}

      <div className="pb-6 border-b border-[#E7E2D8] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
            <span>{activeDoc.category}</span>
            <span aria-hidden="true">·</span>
            <span>Read-Only Archive</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{wordCount.toLocaleString('en-US')} words</span>
          </div>
          <h1 className="font-serif text-2xl font-medium text-[#1C1917]">{activeDoc.title}</h1>
        </div>
        <div className="text-xs font-mono text-[#57534E] shrink-0">{activeDoc.path}</div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <article className="lg:col-span-8 min-w-0">
          <div className="bg-white border border-[#E7E2D8] rounded-lg px-6 py-8 sm:px-10 sm:py-10">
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

        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-base font-medium text-[#1C1917]">Section Index</h2>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer whitespace-nowrap shrink-0"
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

          <div className="max-h-[56vh] overflow-y-auto pr-1">
            {filteredHeadings.length === 0 ? (
              <p className="text-sm text-[#78716C] py-3">No matching sections found.</p>
            ) : (
              <ol className="space-y-1">
                {filteredHeadings.map((heading, index) => (
                  <li key={heading.id}>
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById(heading.id)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className={`w-full text-left py-1.5 px-2 rounded-md text-sm transition-colors hover:bg-[#F2EEE6] text-[#44403C] hover:text-[#1C1917] cursor-pointer flex items-baseline gap-2.5 ${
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
        </aside>
      </div>
    </div>
  );
}
