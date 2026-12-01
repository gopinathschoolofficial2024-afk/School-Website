import React, { useRef, useState } from 'react';
import {
  Bold,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Table,
} from 'lucide-react';
import { cmsService } from '../services/cms';
import { SafeRichText } from '../utils/richText';

interface RichTextEditorProps {
  value: string;
  onChange: (nextHtml: string) => void;
  label: string;
}

export function RichTextEditor({ value, onChange, label }: RichTextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const updated = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(updated);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + selected.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">{label}</span>
        <button
          type="button"
          onClick={() => setShowPreview((p) => !p)}
          className="text-xs font-semibold text-[#0B1F4A] hover:underline"
        >
          {showPreview ? 'Edit Content' : 'Live Preview'}
        </button>
      </div>

      {!showPreview ? (
        <div className="rounded-xl border border-slate-300 overflow-hidden bg-white">
          <div className="flex flex-wrap items-center gap-1 px-2.5 py-2 bg-[#F4F7FB] border-b border-slate-200">
            <button
              type="button"
              onClick={() => insertSnippet('\n<h2>', '</h2>\n', 'Section Heading')}
              title="Heading 2"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              <Heading2 className="w-3.5 h-3.5" /> H2
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('\n<h3>', '</h3>\n', 'Subheading')}
              title="Heading 3"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              <Heading3 className="w-3.5 h-3.5" /> H3
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('<strong>', '</strong>', 'Bold text')}
              title="Bold"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('<em>', '</em>', 'Italic text')}
              title="Italic"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                insertSnippet('\n<ul>\n  <li>', '</li>\n  <li>Item 2</li>\n</ul>\n', 'Item 1')
              }
              title="Bulleted list"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                insertSnippet('\n<ol>\n  <li>', '</li>\n  <li>Step 2</li>\n</ol>\n', 'Step 1')
              }
              title="Numbered list"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                insertSnippet(
                  '\n<table>\n  <thead><tr><th>Column 1</th><th>Column 2</th></tr></thead>\n  <tbody><tr><td>',
                  '</td><td>Details</td></tr></tbody>\n</table>\n',
                  'Item'
                )
              }
              title="Insert Table"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700"
            >
              <Table className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowLinkInput((s) => !s)}
              title="Insert Link"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
            <label
              title="Upload Image"
              className="p-1.5 rounded-lg hover:bg-white text-slate-700 cursor-pointer inline-flex items-center gap-1 text-xs"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{uploading ? '...' : 'Image'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setUploadError(null);
                  setUploading(true);
                  try {
                    const url = await cmsService.uploadFile(file);
                    insertSnippet(`\n<img src="${url}" alt="School document image" />\n`);
                  } catch (err) {
                    setUploadError(err instanceof Error ? err.message : 'Image upload failed');
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
          </div>

          {showLinkInput && (
            <div className="p-2.5 bg-[#FBF6E8] border-b border-slate-200 flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Link text"
                value={linkText}
                onChange={(e) => setLinkText(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs flex-1 min-w-[120px]"
              />
              <input
                type="text"
                placeholder="/notices or https://..."
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs flex-1 min-w-[160px]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!linkUrl.trim()) return;
                  const safeTxt = linkText.trim() || linkUrl.trim();
                  insertSnippet(`<a href="${linkUrl.trim()}" target="_blank">${safeTxt}</a>`);
                  setLinkText('');
                  setLinkUrl('');
                  setShowLinkInput(false);
                }}
                className="px-3 py-1 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold"
              >
                Insert
              </button>
            </div>
          )}

          {uploadError && (
            <p className="px-3 py-1.5 text-xs text-red-600 bg-red-50 border-b border-red-100">
              {uploadError}
            </p>
          )}

          <textarea
            ref={textareaRef}
            rows={9}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="<p>Write page content using the formatting toolbar above...</p>"
            className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono-tabular focus:outline-none"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5 min-h-[180px]">
          {value.trim() ? (
            <SafeRichText html={value} />
          ) : (
            <p className="text-xs text-slate-400 italic">Nothing written yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
