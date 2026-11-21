import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { DataTable } from './DataTable';

/**
 * Renders agent text. react-markdown never injects raw HTML and strips unsafe
 * link targets, so agent output cannot run scripts.
 */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node: _node, ...props }) => (
            <a {...props} target="_blank" rel="noopener noreferrer" />
          ),
          table: ({ node, children }) =>
            node ? <DataTable node={node}>{children}</DataTable> : <table>{children}</table>,
          img: () => null,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
