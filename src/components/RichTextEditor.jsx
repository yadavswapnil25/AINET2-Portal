import React, { useEffect, useRef } from 'react';
import { Bold, Italic, Underline, List, ListOrdered, Link2, Unlink, RemoveFormatting } from 'lucide-react';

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

const normalizeUrl = (url) => {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return `mailto:${trimmed}`;
  return `https://${trimmed}`;
};

const RichTextEditor = ({ value, onChange, placeholder = '', minHeight = 120 }) => {
  const editorRef = useRef(null);

  // Only push the value into the DOM when it differs, so the caret does not jump while typing.
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = toHtml(value);
    if (el.innerHTML !== html) el.innerHTML = html;
  }, [value]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const text = el.textContent.trim();
    const hasList = el.querySelector('li');
    onChange(text || hasList ? el.innerHTML : '');
  };

  const exec = (command, arg = null) => {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    emitChange();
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

  const handlePaste = (e) => {
    // Paste as plain text so styles from Word/web pages do not come along.
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
    emitChange();
  };

  const buttons = [
    { icon: Bold, title: 'Bold', action: () => exec('bold') },
    { icon: Italic, title: 'Italic', action: () => exec('italic') },
    { icon: Underline, title: 'Underline', action: () => exec('underline') },
    { icon: List, title: 'Bullet list', action: () => exec('insertUnorderedList') },
    { icon: ListOrdered, title: 'Numbered list', action: () => exec('insertOrderedList') },
    { icon: Link2, title: 'Add link', action: addLink },
    { icon: Unlink, title: 'Remove link', action: () => exec('unlink') },
    { icon: RemoveFormatting, title: 'Clear formatting', action: () => exec('removeFormat') },
  ];

  return (
    <div className="border border-gray-200 rounded-lg focus-within:ring-2 focus-within:ring-teal-500">
      <div className="flex flex-wrap gap-1 border-b border-gray-200 bg-gray-50 px-2 py-1 rounded-t-lg">
        {buttons.map(({ icon: Icon, title, action }) => (
          <button
            key={title}
            type="button"
            title={title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={action}
            className="p-1.5 rounded hover:bg-gray-200 text-gray-700"
          >
            <Icon size={16} />
          </button>
        ))}
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={emitChange}
        onBlur={emitChange}
        onPaste={handlePaste}
        data-placeholder={placeholder}
        style={{ minHeight }}
        className="px-3 py-2 text-sm outline-none overflow-y-auto max-h-80 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-blue-600 [&_a]:underline empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400"
      />
    </div>
  );
};

export default RichTextEditor;
