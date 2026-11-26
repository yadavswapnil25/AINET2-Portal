import React, { useEffect, useRef, useState } from 'react';
import {
  Bold, Italic, Underline, List, ListOrdered, Link2, Unlink, RemoveFormatting,
  Heading2, Heading3, Pilcrow, Quote, Minus, Image as ImageIcon, Undo2, Redo2, Code2, Loader2,
} from 'lucide-react';

// Old descriptions were saved as plain text; turn their line breaks into <br> so they keep their layout.
const toHtml = (value) => {
  if (!value) return '';
  if (/<[a-z][\s\S]*>/i.test(value)) return value;
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
};

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const normalizeUrl = (url) => {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return `mailto:${trimmed}`;
  return `https://${trimmed}`;
};

/**
 * Small editor built on contentEditable.
 *
 * `full` adds what long articles need: headings, quotes, dividers, images
 * (uploaded through `onUploadImage(file) => Promise<url>`), undo/redo and an
 * HTML view. Without it the editor stays the compact one used for descriptions.
 */
const RichTextEditor = ({
  value,
  onChange,
  placeholder = '',
  minHeight = 120,
  maxHeight = 320,
  full = false,
  onUploadImage,
}) => {
  const editorRef = useRef(null);
  const imageInputRef = useRef(null);
  const savedRange = useRef(null);
  const [showHtml, setShowHtml] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Only push the value into the DOM when it differs, so the caret does not jump while typing.
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = toHtml(value);
    if (el.innerHTML !== html) el.innerHTML = html;
  }, [value, showHtml]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const text = el.textContent.trim();
    const hasContent = el.querySelector('li, img, hr');
    onChange(text || hasContent ? el.innerHTML : '');
  };

  const exec = (command, arg = null) => {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    emitChange();
  };

  const saveSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0 && editorRef.current?.contains(selection.anchorNode)) {
      savedRange.current = selection.getRangeAt(0).cloneRange();
    } else {
      savedRange.current = null;
    }
  };

  const restoreSelection = () => {
    editorRef.current?.focus();
    const selection = window.getSelection();
    if (savedRange.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
  };

  const addLink = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !editorRef.current?.contains(selection.anchorNode)) {
      editorRef.current?.focus();
    }
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    const existing = selection?.anchorNode?.parentElement?.closest('a')?.getAttribute('href') || '';
    const input = window.prompt('Enter link URL', existing || 'https://');
    if (input === null) return;
    const url = normalizeUrl(input);
    if (!url) return;

    editorRef.current?.focus();
    if (range) {
      selection.removeAllRanges();
      selection.addRange(range);
    }

    if (range && !range.collapsed) {
      document.execCommand('createLink', false, url);
    } else {
      // Nothing selected: insert the URL itself as the link text.
      const safe = url.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      document.execCommand('insertHTML', false, `<a href="${safe}">${safe}</a>&nbsp;`);
    }

    editorRef.current?.querySelectorAll('a').forEach((a) => {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    });
    emitChange();
  };

  const pickImage = () => {
    saveSelection();
    imageInputRef.current?.click();
  };

  const insertImage = async (file) => {
    if (!file || !onUploadImage) return;
    setUploading(true);
    try {
      const url = await onUploadImage(file);
      if (!url) return;
      restoreSelection();
      const safe = url.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      document.execCommand('insertHTML', false, `<p><img src="${safe}" alt=""></p><p><br></p>`);
      emitChange();
    } finally {
      setUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handlePaste = (e) => {
    // Paste as plain text so styles from Word/web pages do not come along.
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (full) {
      // Keep the paragraphs of pasted articles.
      const paragraphs = text.replace(/\r\n/g, '\n').split(/\n\s*\n/).filter((p) => p.trim() !== '');
      if (paragraphs.length > 1) {
        const html = paragraphs.map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
        document.execCommand('insertHTML', false, html);
        emitChange();
        return;
      }
    }
    document.execCommand('insertText', false, text);
    emitChange();
  };

  const buttons = full
    ? [
        { icon: Pilcrow, title: 'Paragraph', action: () => exec('formatBlock', '<p>') },
        { icon: Heading2, title: 'Heading', action: () => exec('formatBlock', '<h2>') },
        { icon: Heading3, title: 'Sub-heading', action: () => exec('formatBlock', '<h3>') },
        { divider: true },
        { icon: Bold, title: 'Bold', action: () => exec('bold') },
        { icon: Italic, title: 'Italic', action: () => exec('italic') },
        { icon: Underline, title: 'Underline', action: () => exec('underline') },
        { divider: true },
        { icon: List, title: 'Bullet list', action: () => exec('insertUnorderedList') },
        { icon: ListOrdered, title: 'Numbered list', action: () => exec('insertOrderedList') },
        { icon: Quote, title: 'Quote', action: () => exec('formatBlock', '<blockquote>') },
        { icon: Minus, title: 'Divider line', action: () => exec('insertHorizontalRule') },
        { divider: true },
        { icon: Link2, title: 'Add link', action: addLink },
        { icon: Unlink, title: 'Remove link', action: () => exec('unlink') },
        ...(onUploadImage ? [{ icon: uploading ? Loader2 : ImageIcon, title: 'Insert image', action: pickImage, busy: uploading }] : []),
        { divider: true },
        { icon: RemoveFormatting, title: 'Clear formatting', action: () => exec('removeFormat') },
        { icon: Undo2, title: 'Undo', action: () => exec('undo') },
        { icon: Redo2, title: 'Redo', action: () => exec('redo') },
      ]
    : [
        { icon: Bold, title: 'Bold', action: () => exec('bold') },
        { icon: Italic, title: 'Italic', action: () => exec('italic') },
        { icon: Underline, title: 'Underline', action: () => exec('underline') },
        { icon: List, title: 'Bullet list', action: () => exec('insertUnorderedList') },
        { icon: ListOrdered, title: 'Numbered list', action: () => exec('insertOrderedList') },
        { icon: Link2, title: 'Add link', action: addLink },
        { icon: Unlink, title: 'Remove link', action: () => exec('unlink') },
        { icon: RemoveFormatting, title: 'Clear formatting', action: () => exec('removeFormat') },
      ];

  const articleStyles = full
    ? ' text-[15px] leading-relaxed [&_p]:my-2 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1 [&_h4]:font-semibold [&_h5]:font-semibold [&_h6]:font-semibold [&_blockquote]:border-l-4 [&_blockquote]:border-teal-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded [&_img]:inline-block [&_hr]:my-4 [&_table]:border-collapse [&_td]:border [&_td]:px-2 [&_th]:border [&_th]:px-2'
    : ' text-sm';

  return (
    <div className="border border-gray-200 rounded-lg focus-within:ring-2 focus-within:ring-teal-500 bg-white">
      <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 bg-gray-50 px-2 py-1 rounded-t-lg">
        {!showHtml && buttons.map((button, index) => {
          if (button.divider) return <span key={`d${index}`} className="mx-1 h-5 w-px bg-gray-300" aria-hidden="true" />;
          const { icon: Icon, title, action, busy } = button;
          return (
            <button
              key={title}
              type="button"
              title={title}
              aria-label={title}
              disabled={busy}
              onMouseDown={(e) => e.preventDefault()}
              onClick={action}
              className="p-1.5 rounded hover:bg-gray-200 text-gray-700 disabled:opacity-50"
            >
              <Icon size={16} className={busy ? 'animate-spin' : undefined} />
            </button>
          );
        })}
        {full && (
          <button
            type="button"
            onClick={() => setShowHtml((v) => !v)}
            className={`ml-auto inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${showHtml ? 'bg-teal-600 text-white' : 'text-gray-700 hover:bg-gray-200'}`}
            title="Edit the HTML directly"
          >
            <Code2 size={14} /> {showHtml ? 'Back to editor' : 'HTML'}
          </button>
        )}
      </div>

      {showHtml ? (
        <textarea
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          style={{ minHeight, maxHeight }}
          className="block w-full resize-y px-3 py-2 font-mono text-xs text-gray-800 outline-none rounded-b-lg"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onBlur={emitChange}
          onPaste={handlePaste}
          data-placeholder={placeholder}
          style={{ minHeight, maxHeight }}
          className={`px-3 py-2 outline-none overflow-y-auto [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-blue-600 [&_a]:underline empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400${articleStyles}`}
        />
      )}

      {full && onUploadImage && (
        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => insertImage(e.target.files?.[0])}
        />
      )}
    </div>
  );
};

export default RichTextEditor;
