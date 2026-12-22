/**
 * Safely render simple Markdown-style output (headings, paragraphs, bullet/numbered lists,
 * **bold**, `inline code`, and fenced code blocks) without dangerouslySetInnerHTML.
 */

function renderInline(text, keyPrefix) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-${idx}`}
          className="px-1 py-0.5 rounded bg-subtle text-[13px] font-mono text-ink"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export default function FormattedText({ content }) {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let listItems = [];
  let listType = null; // 'ul' | 'ol'
  let codeLines = [];
  let inCodeBlock = false;

  const flushList = (key) => {
    if (listItems.length === 0) return;
    if (listType === 'ol') {
      blocks.push(
        <ol
          key={`ol-${key}`}
          className="list-decimal pl-5 space-y-1.5 text-[15px] leading-[1.68] text-ink-secondary"
        >
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `ol-${key}-${i}`)}</li>
          ))}
        </ol>,
      );
    } else {
      blocks.push(
        <ul
          key={`ul-${key}`}
          className="list-disc pl-5 space-y-1.5 text-[15px] leading-[1.68] text-ink-secondary"
        >
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `ul-${key}-${i}`)}</li>
          ))}
        </ul>,
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      flushList(index);
      if (inCodeBlock) {
        blocks.push(
          <pre
            key={`code-${index}`}
            className="overflow-x-auto rounded-md border border-border bg-subtle p-3.5 text-[13px] font-mono text-ink"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>,
        );
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    if (!trimmed) {
      flushList(index);
      return;
    }

    if (trimmed.startsWith('### ')) {
      flushList(index);
      blocks.push(
        <h4 key={`h4-${index}`} className="text-[15px] font-semibold text-ink pt-2">
          {renderInline(trimmed.slice(4), `h4-${index}`)}
        </h4>,
      );
      return;
    }

    if (trimmed.startsWith('## ')) {
      flushList(index);
      blocks.push(
        <h3
          key={`h3-${index}`}
          className="text-[17px] font-semibold text-ink pt-3 pb-1 border-b border-border/70"
        >
          {renderInline(trimmed.slice(3), `h3-${index}`)}
        </h3>,
      );
      return;
    }

    if (trimmed.startsWith('# ')) {
      flushList(index);
      blocks.push(
        <h2
          key={`h2-${index}`}
          className="text-[20px] font-semibold text-ink pt-3"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          {renderInline(trimmed.slice(2), `h2-${index}`)}
        </h2>,
      );
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (listType && listType !== 'ul') flushList(index);
      listType = 'ul';
      listItems.push(bulletMatch[1]);
      return;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      if (listType && listType !== 'ol') flushList(index);
      listType = 'ol';
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(index);
    blocks.push(
      <p key={`p-${index}`} className="text-[15px] leading-[1.7] text-ink-secondary">
        {renderInline(trimmed, `p-${index}`)}
      </p>,
    );
  });

  flushList('end');
  if (inCodeBlock && codeLines.length > 0) {
    blocks.push(
      <pre
        key="code-end"
        className="overflow-x-auto rounded-md border border-border bg-subtle p-3.5 text-[13px] font-mono text-ink"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>,
    );
  }

  return <div className="space-y-3">{blocks}</div>;
}
