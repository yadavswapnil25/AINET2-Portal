import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  Plus, Trash2, Upload, Image as ImageIcon, ChevronLeft, ChevronRight, ChevronUp, ChevronDown,
  Star, ExternalLink, DownloadCloud, Loader2, X, Search, CheckCircle2, AlertTriangle, MinusCircle,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import RichTextEditor from '../components/RichTextEditor';
import { blogAPI } from '../utils/api';
import { webAppUrl } from '../utils/constants';
import { shrinkImage } from '../utils/shrinkImage';

// AINET Adda: the articles shown on the website's AINET Adda page.

const DEFAULT_IMPORT_URL = 'https://ppthakur.com/category/english-articles/';

const emptyForm = {
  title: '', slug: '', author_name: '', excerpt: '', content: '', status: 'draft', published_at: '',
  tags: '', category: '', is_featured: false, meta_title: '', meta_description: '',
};

const inputClass = 'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500';
const labelClass = 'block text-sm font-medium text-gray-700 mb-1';
const hintClass = 'mt-1 text-xs text-gray-500';

// ISO date from the API <-> value of <input type="datetime-local"> in the admin's own timezone.
const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (value) => (value ? new Date(value).toISOString() : '');

const formatDate = (iso) => (iso
  ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  : '—');

const errorMessage = (e, fallback) => {
  // Upload refused by the web server or PHP for being too big. nginx answers
  // without CORS headers, so the browser then reports no response at all.
  if (e?.response?.status === 413) return 'The picture is too large for the server. Choose a smaller picture.';
  if (e?.request && !e?.response) return 'No answer from the server. If you added a picture, it may be too large for the server; try a smaller one.';

  const data = e?.response?.data;
  const errors = data?.errors;
  if (errors && typeof errors === 'object') {
    const first = Object.values(errors)[0];
    if (Array.isArray(first) && first[0]) return first[0];
    if (typeof first === 'string') return first;
  }
  return data?.message || fallback;
};

const postUrl = (slug) => `${webAppUrl.replace(/\/$/, '')}/ainet-adda/${slug}`;

const StatusBadge = ({ post }) => {
  if (post.status === 'published' && post.is_scheduled) {
    return <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">Scheduled</span>;
  }
  if (post.status === 'published') {
    return <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 ring-1 ring-green-200">Published</span>;
  }
  return <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 ring-1 ring-gray-200">Draft</span>;
};

const AddaManagement = () => {
  const [posts, setPosts] = useState([]);
  const [counts, setCounts] = useState({ all: 0, published: 0, draft: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [perPage, setPerPage] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('published_at');
  const [sortOrder, setSortOrder] = useState('desc');

  // Editor
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loadingPost, setLoadingPost] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [dirty, setDirty] = useState(false);
  const [showSeo, setShowSeo] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [removeImage, setRemoveImage] = useState(false);
  const [savedPost, setSavedPost] = useState(null);
  const fileInputRef = useRef(null);

  // Import
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState(DEFAULT_IMPORT_URL);
  const [importStatus, setImportStatus] = useState('published');
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState(null);

  const [confirmState, setConfirmState] = useState({ open: false, ids: [], message: '', confirming: false });

  // Search after the admin stops typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchPosts = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await blogAPI.getPosts({
        page: currentPage,
        per_page: perPage,
        search: searchTerm,
        status: statusFilter,
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      if (response.status) {
        setPosts(response.data.blogs);
        setCounts(response.data.counts);
        setTotalPages(response.data.pagination.last_page);
        setTotalRecords(response.data.pagination.total);
        setSelectedIds([]);
        if (currentPage > response.data.pagination.last_page && response.data.pagination.last_page > 0) {
          setCurrentPage(response.data.pagination.last_page);
        }
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to load posts');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, perPage, searchTerm, statusFilter, sortBy, sortOrder]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  // Free the preview of a picked file.
  useEffect(() => () => {
    if (imagePreview && imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  /* ----- Editor ----- */

  const updateForm = (changes) => {
    setForm((f) => ({ ...f, ...changes }));
    setDirty(true);
  };

  const resetImage = (url = '') => {
    setImageFile(null);
    setRemoveImage(false);
    setImagePreview(url);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openCreate = () => {
    setEditingId(null);
    setSavedPost(null);
    setForm(emptyForm);
    setShowSeo(false);
    resetImage();
    setDirty(false);
    setEditorOpen(true);
  };

  const openEdit = async (id) => {
    setEditingId(id);
    setSavedPost(null);
    setForm(emptyForm);
    setShowSeo(false);
    resetImage();
    setDirty(false);
    setEditorOpen(true);
    setLoadingPost(true);
    try {
      const res = await blogAPI.getPost(id);
      const post = res.data.blog;
      setSavedPost(post);
      setForm({
        title: post.title || '',
        slug: post.slug || '',
        author_name: post.author_name || '',
        excerpt: post.excerpt || '',
        content: post.content || '',
        status: post.status || 'draft',
        published_at: toLocalInput(post.published_at),
        tags: (post.tags || []).join(', '),
        category: post.category || '',
        is_featured: !!post.is_featured,
        meta_title: post.meta_title || '',
        meta_description: post.meta_description || '',
      });
      setShowSeo(!!(post.meta_title || post.meta_description));
      resetImage(post.featured_image_url || '');
    } catch (e) {
      console.error(e);
      toast.error(errorMessage(e, 'Could not open this post'));
      setEditorOpen(false);
    } finally {
      setLoadingPost(false);
    }
  };

  const closeEditor = () => {
    if (saving) return;
    if (dirty && !window.confirm('Discard your changes to this post?')) return;
    setEditorOpen(false);
  };

  const uploadInlineImage = async (file) => {
    try {
      const res = await blogAPI.uploadImage(await shrinkImage(file));
      return res.data.url;
    } catch (e) {
      toast.error(errorMessage(e, 'Image upload failed'));
      return null;
    }
  };

  const savePost = async () => {
    if (!form.title.trim()) {
      toast.error('Title is required');
      return;
    }
    const hasText = form.content.replace(/<[^>]*>|&nbsp;/g, '').trim() !== '' || /<img\s/i.test(form.content);
    if (form.status === 'published' && !hasText) {
      toast.error('Add the article text before publishing');
      return;
    }

    const fields = {
      title: form.title.trim(),
      author_name: form.author_name.trim(),
      excerpt: form.excerpt.trim(),
      content: form.content,
      status: form.status,
      published_at: fromLocalInput(form.published_at),
      tags: form.tags,
      category: form.category.trim(),
      is_featured: form.is_featured,
      meta_title: form.meta_title.trim(),
      meta_description: form.meta_description.trim(),
      featuredImageFile: imageFile,
      removeFeaturedImage: removeImage && !imageFile,
    };
    if (editingId || form.slug.trim()) fields.slug = form.slug.trim();

    setSaving(true);
    try {
      const res = editingId ? await blogAPI.updatePost(editingId, fields) : await blogAPI.createPost(fields);
      if (res.status) {
        toast.success(editingId ? 'Post updated' : (form.status === 'published' ? 'Post published' : 'Draft saved'));
        setDirty(false);
        setEditorOpen(false);
        fetchPosts();
      } else {
        toast.error(res.message || 'Save failed');
      }
    } catch (e) {
      console.error(e);
      toast.error(errorMessage(e, 'Save failed'));
    } finally {
      setSaving(false);
    }
  };

  /* ----- Delete ----- */

  const requestDelete = (ids) => {
    const idsArr = Array.isArray(ids) ? ids : [ids];
    const one = idsArr.length === 1 ? posts.find((p) => p.id === idsArr[0]) : null;
    setConfirmState({
      open: true,
      ids: idsArr,
      message: one ? `Delete "${one.title}"? This cannot be undone.` : `Delete ${idsArr.length} posts? This cannot be undone.`,
      confirming: false,
    });
  };

  const confirmDelete = async () => {
    const { ids } = confirmState;
    setConfirmState((s) => ({ ...s, confirming: true }));
    try {
      const res = ids.length === 1 ? await blogAPI.deletePost(ids[0]) : await blogAPI.bulkDeletePosts(ids);
      if (res.status) {
        toast.success(ids.length === 1 ? 'Post deleted' : `${ids.length} posts deleted`);
        fetchPosts();
      } else {
        toast.error('Delete failed');
      }
    } catch (e) {
      console.error(e);
      toast.error(errorMessage(e, 'Delete failed'));
    } finally {
      setConfirmState({ open: false, ids: [], message: '', confirming: false });
    }
  };

  /* ----- Import ----- */

  const openImport = () => {
    setImportReport(null);
    setImportOpen(true);
  };

  const runImport = async () => {
    if (!importUrl.trim()) {
      toast.error('Enter the blog address');
      return;
    }
    setImporting(true);
    setImportReport(null);
    try {
      const res = await blogAPI.importPosts({ url: importUrl.trim(), status: importStatus });
      setImportReport(res.data);
      toast.success(res.message || 'Import finished');
      fetchPosts();
    } catch (e) {
      console.error(e);
      toast.error(errorMessage(e, 'Import failed'));
    } finally {
      setImporting(false);
    }
  };

  /* ----- Table helpers ----- */

  const toggleSelectAll = () => {
    setSelectedIds(selectedIds.length === posts.length ? [] : posts.map((p) => p.id));
  };
  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const sortOn = (field) => {
    setSortOrder(sortBy === field && sortOrder === 'desc' ? 'asc' : 'desc');
    setSortBy(field);
    setCurrentPage(1);
  };
  const SortIcon = ({ field }) => {
    const active = sortBy === field;
    return (
      <span className="flex flex-col items-center">
        <ChevronUp size={14} className={active && sortOrder === 'asc' ? 'text-teal-600' : 'text-gray-300'} />
        <ChevronDown size={14} className={active && sortOrder === 'desc' ? 'text-teal-600' : 'text-gray-300'} />
      </span>
    );
  };

  const tabs = [
    { value: '', label: 'All', count: counts.all },
    { value: 'published', label: 'Published', count: counts.published },
    { value: 'draft', label: 'Drafts', count: counts.draft },
  ];

  const saveLabel = form.status === 'published' ? (editingId ? 'Update' : 'Publish') : 'Save draft';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">AINET Adda</h1>
          <p className="text-sm text-gray-600">Articles on the website's AINET Adda page</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={openImport} className="inline-flex items-center gap-2 rounded border border-teal-600 px-3 py-2 text-sm text-teal-700 hover:bg-teal-50">
            <DownloadCloud size={16} />
            Import articles
          </button>
          <button onClick={openCreate} className="inline-flex items-center gap-2 rounded bg-teal-600 px-3 py-2 text-sm text-white hover:bg-teal-700">
            <Plus size={16} />
            New post
          </button>
          <button
            onClick={() => selectedIds.length && requestDelete(selectedIds)}
            disabled={!selectedIds.length}
            className={`inline-flex items-center gap-2 rounded px-3 py-2 text-sm text-white ${selectedIds.length ? 'bg-red-600 hover:bg-red-700' : 'cursor-not-allowed bg-red-400'}`}
          >
            <Trash2 size={16} />
            Delete selected{selectedIds.length ? ` (${selectedIds.length})` : ''}
          </button>
        </div>
      </div>

      <div className="rounded-lg bg-white p-4 shadow">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1" role="tablist" aria-label="Filter by status">
            {tabs.map((tab) => (
              <button
                key={tab.label}
                role="tab"
                aria-selected={statusFilter === tab.value}
                onClick={() => { setStatusFilter(tab.value); setCurrentPage(1); }}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${statusFilter === tab.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
              >
                {tab.label} <span className="ml-1 text-xs text-gray-500">{tab.count}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative w-full md:w-72">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, author, text..."
                className={`${inputClass} pl-9`}
                aria-label="Search posts"
              />
            </div>
            <select
              value={perPage}
              onChange={(e) => { setPerPage(Number(e.target.value)); setCurrentPage(1); }}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
              aria-label="Posts per page"
            >
              <option value={10}>10 per page</option>
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg bg-white shadow">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input type="checkbox" aria-label="Select all" checked={posts.length > 0 && selectedIds.length === posts.length} onChange={toggleSelectAll} />
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Picture</th>
                <th onClick={() => sortOn('title')} className="cursor-pointer px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 hover:bg-gray-100">
                  <div className="flex items-center gap-2">Title <SortIcon field="title" /></div>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Author</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Status</th>
                <th onClick={() => sortOn('published_at')} className="cursor-pointer px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 hover:bg-gray-100">
                  <div className="flex items-center gap-2">Date <SortIcon field="published_at" /></div>
                </th>
                <th onClick={() => sortOn('views_count')} className="cursor-pointer px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 hover:bg-gray-100">
                  <div className="flex items-center gap-2">Views <SortIcon field="views_count" /></div>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {isLoading && posts.length === 0 ? (
                <tr><td colSpan={8} className="px-6 py-12 text-center text-sm text-gray-500"><Loader2 size={18} className="mr-2 inline animate-spin" />Loading posts...</td></tr>
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <p className="text-sm text-gray-600">{searchTerm || statusFilter ? 'No posts match these filters.' : 'No posts yet.'}</p>
                    {!searchTerm && !statusFilter && (
                      <div className="mt-4 flex justify-center gap-3">
                        <button onClick={openImport} className="rounded border border-teal-600 px-3 py-2 text-sm text-teal-700 hover:bg-teal-50">Import articles</button>
                        <button onClick={openCreate} className="rounded bg-teal-600 px-3 py-2 text-sm text-white hover:bg-teal-700">Write a post</button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : posts.map((p) => (
                <tr key={p.id} className={`hover:bg-gray-50 ${isLoading ? 'opacity-60' : ''}`}>
                  <td className="px-4 py-3 align-top">
                    <input type="checkbox" aria-label={`Select ${p.title}`} checked={selectedIds.includes(p.id)} onChange={() => toggleSelect(p.id)} />
                  </td>
                  <td className="px-4 py-3 align-top">
                    {p.featured_image_url ? (
                      <img src={p.featured_image_url} alt="" className="h-12 w-16 rounded object-cover ring-1 ring-gray-200" />
                    ) : (
                      <div className="flex h-12 w-16 items-center justify-center rounded bg-gray-100 text-gray-400"><ImageIcon size={16} /></div>
                    )}
                  </td>
                  <td className="max-w-md px-4 py-3 align-top">
                    <button onClick={() => openEdit(p.id)} className="text-left text-sm font-medium text-gray-900 hover:text-teal-700">
                      {p.title}
                    </button>
                    {p.excerpt && <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">{p.excerpt}</p>}
                    <div className="mt-1 flex flex-wrap gap-1">
                      {p.category && <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[11px] text-teal-700">{p.category}</span>}
                      {(p.tags || []).slice(0, 3).map((t) => <span key={t} className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600">{t}</span>)}
                      {p.is_imported && <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] text-blue-700">Imported</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-gray-700">{p.author_name || <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge post={p} />
                      {p.is_featured && <Star size={15} className="fill-amber-400 text-amber-400" aria-label="Featured" />}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-top text-sm text-gray-700">{formatDate(p.published_at)}</td>
                  <td className="px-4 py-3 align-top text-sm text-gray-700">{p.views_count ?? 0}</td>
                  <td className="whitespace-nowrap px-4 py-3 align-top text-sm">
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(p.id)} className="rounded bg-gray-100 px-3 py-1.5 text-xs hover:bg-gray-200">Edit</button>
                      {p.status === 'published' && !p.is_scheduled && (
                        <a href={postUrl(p.slug)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded bg-teal-50 px-2.5 py-1.5 text-xs text-teal-700 hover:bg-teal-100" title="Open on the website">
                          <ExternalLink size={13} /> View
                        </a>
                      )}
                      <button onClick={() => requestDelete(p.id)} className="rounded bg-red-50 px-3 py-1.5 text-xs text-red-700 hover:bg-red-100">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-gray-200 px-6 py-3">
            <p className="text-sm text-gray-700">
              Showing <span className="font-medium">{(currentPage - 1) * perPage + 1}</span> to{' '}
              <span className="font-medium">{Math.min(currentPage * perPage, totalRecords)}</span> of{' '}
              <span className="font-medium">{totalRecords}</span>
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="rounded border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40" aria-label="Previous page">
                <ChevronLeft size={18} />
              </button>
              <span className="text-sm text-gray-700">Page {currentPage} of {totalPages}</span>
              <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="rounded border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40" aria-label="Next page">
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmState.open}
        title="Confirm delete"
        message={confirmState.message}
        confirmText="Delete"
        cancelText="Cancel"
        confirming={confirmState.confirming}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmState({ open: false, ids: [], message: '', confirming: false })}
      />

      {/* ---------- Editor ---------- */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="adda-editor-title">
          <div className="flex max-h-[95vh] w-full max-w-6xl flex-col rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 id="adda-editor-title" className="text-lg font-semibold">{editingId ? 'Edit post' : 'New post'}</h3>
              <button onClick={closeEditor} className="rounded p-1 text-gray-500 hover:bg-gray-100" aria-label="Close"><X size={20} /></button>
            </div>

            {loadingPost ? (
              <div className="flex flex-1 items-center justify-center p-16 text-sm text-gray-500"><Loader2 size={18} className="mr-2 animate-spin" />Loading post...</div>
            ) : (
              <div className="flex-1 overflow-y-auto p-5">
                <div className="grid gap-6 lg:grid-cols-3">
                  <div className="space-y-4 lg:col-span-2">
                    <div>
                      <label htmlFor="adda-title" className={labelClass}>Title *</label>
                      <input id="adda-title" type="text" value={form.title} onChange={(e) => updateForm({ title: e.target.value })} className={`${inputClass} text-base font-medium`} placeholder="Post title" />
                    </div>
                    <div>
                      <span className={labelClass}>Article</span>
                      <RichTextEditor
                        full
                        value={form.content}
                        onChange={(html) => updateForm({ content: html })}
                        onUploadImage={uploadInlineImage}
                        placeholder="Write the article..."
                        minHeight={360}
                        maxHeight="55vh"
                      />
                    </div>
                    <div>
                      <label htmlFor="adda-excerpt" className={labelClass}>Summary</label>
                      <textarea id="adda-excerpt" rows={3} value={form.excerpt} onChange={(e) => updateForm({ excerpt: e.target.value })} className={inputClass} maxLength={1000} placeholder="A sentence or two about the article" />
                      <p className={hintClass}>Shown on the AINET Adda page. Leave empty to use the start of the article.</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-3 rounded-lg border border-gray-200 p-4">
                      <h4 className="text-sm font-semibold text-gray-900">Publishing</h4>
                      <div>
                        <label htmlFor="adda-status" className={labelClass}>Status</label>
                        <select id="adda-status" value={form.status} onChange={(e) => updateForm({ status: e.target.value })} className={inputClass}>
                          <option value="draft">Draft (not on the website)</option>
                          <option value="published">Published</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="adda-date" className={labelClass}>Publish date</label>
                        <input id="adda-date" type="datetime-local" value={form.published_at} onChange={(e) => updateForm({ published_at: e.target.value })} className={inputClass} />
                        <p className={hintClass}>Empty = when you publish. A future date schedules the post.</p>
                      </div>
                      <label className="flex items-start gap-2 text-sm text-gray-700">
                        <input type="checkbox" className="mt-0.5" checked={form.is_featured} onChange={(e) => updateForm({ is_featured: e.target.checked })} />
                        <span>Feature at the top of AINET Adda</span>
                      </label>
                    </div>

                    <div className="space-y-3 rounded-lg border border-gray-200 p-4">
                      <h4 className="text-sm font-semibold text-gray-900">Picture</h4>
                      <div className="flex aspect-[16/10] items-center justify-center overflow-hidden rounded bg-gray-50 text-gray-400 ring-1 ring-gray-200">
                        {imagePreview && !removeImage ? (
                          <img src={imagePreview} alt="Selected post picture" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center gap-1 text-xs"><ImageIcon size={20} />No picture</div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded bg-gray-100 px-3 py-2 text-sm hover:bg-gray-200">
                          <Upload size={15} /> {imagePreview && !removeImage ? 'Change' : 'Choose'}
                        </button>
                        {imagePreview && !removeImage && (
                          <button
                            type="button"
                            onClick={() => {
                              setImageFile(null);
                              setRemoveImage(true);
                              if (fileInputRef.current) fileInputRef.current.value = '';
                              setDirty(true);
                            }}
                            className="rounded px-3 py-2 text-sm text-red-700 hover:bg-red-50"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        onChange={async (e) => {
                          const input = e.target;
                          const picked = input.files?.[0] || null;
                          if (!picked) return;
                          // Big photos are made smaller first so the server accepts them.
                          const file = await shrinkImage(picked);
                          if (file.size > 5 * 1024 * 1024) {
                            toast.error('Picture must be 5 MB or smaller');
                            input.value = '';
                            return;
                          }
                          setImageFile(file);
                          setRemoveImage(false);
                          setImagePreview(URL.createObjectURL(file));
                          setDirty(true);
                        }}
                      />
                      <p className={hintClass}>Shown on the post card and at the top of the article. JPG, PNG, WebP or GIF. Large photos are resized automatically.</p>
                    </div>

                    <div className="space-y-3 rounded-lg border border-gray-200 p-4">
                      <h4 className="text-sm font-semibold text-gray-900">Details</h4>
                      <div>
                        <label htmlFor="adda-author" className={labelClass}>Author</label>
                        <input id="adda-author" type="text" value={form.author_name} onChange={(e) => updateForm({ author_name: e.target.value })} className={inputClass} placeholder="Name shown on the article" />
                      </div>
                      <div>
                        <label htmlFor="adda-category" className={labelClass}>Category</label>
                        <input id="adda-category" type="text" value={form.category} onChange={(e) => updateForm({ category: e.target.value })} className={inputClass} placeholder="e.g. English Articles" />
                      </div>
                      <div>
                        <label htmlFor="adda-tags" className={labelClass}>Tags</label>
                        <input id="adda-tags" type="text" value={form.tags} onChange={(e) => updateForm({ tags: e.target.value })} className={inputClass} placeholder="Books, Poetry, Teaching" />
                        <p className={hintClass}>Separate with commas. Readers can filter AINET Adda by tag.</p>
                      </div>
                      <div>
                        <label htmlFor="adda-slug" className={labelClass}>Web address</label>
                        <div className="flex items-center rounded-lg border border-gray-200 focus-within:ring-2 focus-within:ring-teal-500">
                          <span className="pl-3 text-xs text-gray-500">/ainet-adda/</span>
                          <input id="adda-slug" type="text" value={form.slug} onChange={(e) => updateForm({ slug: e.target.value })} className="w-full rounded-r-lg px-1 py-2 text-sm focus:outline-none" placeholder="made from the title" />
                        </div>
                        {editingId && savedPost?.status === 'published' && <p className={hintClass}>Changing this breaks links people already shared.</p>}
                      </div>
                    </div>

                    <div className="rounded-lg border border-gray-200">
                      <button type="button" onClick={() => setShowSeo((v) => !v)} className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-gray-900" aria-expanded={showSeo}>
                        Search engines (optional)
                        {showSeo ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                      {showSeo && (
                        <div className="space-y-3 px-4 pb-4">
                          <div>
                            <label htmlFor="adda-meta-title" className={labelClass}>Page title</label>
                            <input id="adda-meta-title" type="text" value={form.meta_title} maxLength={255} onChange={(e) => updateForm({ meta_title: e.target.value })} className={inputClass} placeholder={form.title || 'Defaults to the post title'} />
                          </div>
                          <div>
                            <label htmlFor="adda-meta-desc" className={labelClass}>Description</label>
                            <textarea id="adda-meta-desc" rows={3} value={form.meta_description} maxLength={500} onChange={(e) => updateForm({ meta_description: e.target.value })} className={inputClass} placeholder="Defaults to the summary" />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t px-5 py-3">
              <div>
                {savedPost?.status === 'published' && !savedPost?.is_scheduled && (
                  <a href={postUrl(savedPost.slug)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-teal-700 hover:underline">
                    <ExternalLink size={14} /> View on website
                  </a>
                )}
              </div>
              <div className="flex gap-2">
                <button onClick={closeEditor} disabled={saving} className="rounded bg-gray-100 px-4 py-2 text-sm hover:bg-gray-200 disabled:opacity-50">Cancel</button>
                <button onClick={savePost} disabled={saving || loadingPost} className="inline-flex items-center gap-2 rounded bg-teal-600 px-4 py-2 text-sm text-white hover:bg-teal-700 disabled:opacity-60">
                  {saving && <Loader2 size={15} className="animate-spin" />}
                  {saveLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Import ---------- */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="adda-import-title">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 id="adda-import-title" className="text-lg font-semibold">Import articles</h3>
              <button onClick={() => !importing && setImportOpen(false)} disabled={importing} className="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-40" aria-label="Close"><X size={20} /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <p className="text-sm text-gray-600">
                Copies the full text and pictures of every article from a WordPress blog or category into AINET Adda.
                Links to other websites are removed. Articles imported before are skipped, so you can run it again later to pick up new ones.
              </p>
              <div>
                <label htmlFor="adda-import-url" className={labelClass}>Blog or category address</label>
                <input id="adda-import-url" type="url" value={importUrl} onChange={(e) => setImportUrl(e.target.value)} disabled={importing} className={inputClass} placeholder="https://example.com/category/articles/" />
              </div>
              <div>
                <label htmlFor="adda-import-status" className={labelClass}>Imported articles are</label>
                <select id="adda-import-status" value={importStatus} onChange={(e) => setImportStatus(e.target.value)} disabled={importing} className={inputClass}>
                  <option value="published">Published right away</option>
                  <option value="draft">Saved as drafts to review first</option>
                </select>
              </div>

              {importing && (
                <div className="flex items-center gap-2 rounded-lg bg-teal-50 px-4 py-3 text-sm text-teal-800">
                  <Loader2 size={16} className="animate-spin" />
                  Importing... this can take a minute or two. Keep this window open.
                </div>
              )}

              {importReport && (
                <div className="space-y-3 rounded-lg border border-gray-200 p-4">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded bg-green-50 p-2"><p className="text-xl font-semibold text-green-700">{importReport.imported.length}</p><p className="text-xs text-green-700">imported</p></div>
                    <div className="rounded bg-gray-50 p-2"><p className="text-xl font-semibold text-gray-700">{importReport.skipped.length}</p><p className="text-xs text-gray-600">already there</p></div>
                    <div className={`rounded p-2 ${importReport.failed.length ? 'bg-red-50' : 'bg-gray-50'}`}><p className={`text-xl font-semibold ${importReport.failed.length ? 'text-red-700' : 'text-gray-700'}`}>{importReport.failed.length}</p><p className={`text-xs ${importReport.failed.length ? 'text-red-700' : 'text-gray-600'}`}>failed</p></div>
                  </div>
                  {importReport.imported.length > 0 && (
                    <ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
                      {importReport.imported.map((item) => (
                        <li key={item.id} className="flex items-start gap-2 text-gray-700"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-green-600" />{item.title}</li>
                      ))}
                    </ul>
                  )}
                  {importReport.failed.length > 0 && (
                    <ul className="space-y-1 text-sm">
                      {importReport.failed.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-red-700"><AlertTriangle size={15} className="mt-0.5 shrink-0" /><span><strong>{item.title}</strong>: {item.reason}</span></li>
                      ))}
                    </ul>
                  )}
                  {importReport.imported.length === 0 && importReport.failed.length === 0 && (
                    <p className="flex items-center gap-2 text-sm text-gray-600"><MinusCircle size={15} /> No new articles since the last import.</p>
                  )}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t px-5 py-3">
              <button onClick={() => setImportOpen(false)} disabled={importing} className="rounded bg-gray-100 px-4 py-2 text-sm hover:bg-gray-200 disabled:opacity-50">{importReport ? 'Close' : 'Cancel'}</button>
              <button onClick={runImport} disabled={importing} className="inline-flex items-center gap-2 rounded bg-teal-600 px-4 py-2 text-sm text-white hover:bg-teal-700 disabled:opacity-60">
                {importing ? <Loader2 size={15} className="animate-spin" /> : <DownloadCloud size={15} />}
                {importReport ? 'Import again' : 'Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddaManagement;
