import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Loader2, Mail, MailOpen, Phone, Reply, Search, Trash2, X } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import { contactMessageAPI } from '../utils/api';

// Messages sent from the website's Contact Us page. Each one is also emailed to
// AINET when it arrives (reply to that email to answer the sender).

const formatDateTime = (iso) => (iso
  ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  : '—');

const ContactMessages = () => {
  const [messages, setMessages] = useState([]);
  const [counts, setCounts] = useState({ all: 0, unread: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [perPage, setPerPage] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [viewing, setViewing] = useState(null);
  const [loadingView, setLoadingView] = useState(false);
  const [confirmState, setConfirmState] = useState({ open: false, ids: [], message: '', confirming: false });

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchMessages = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await contactMessageAPI.getMessages({ page: currentPage, per_page: perPage, search: searchTerm, status: statusFilter });
      if (res.status) {
        setMessages(res.data.messages);
        setCounts(res.data.counts);
        setTotalPages(res.data.pagination.last_page);
        setTotalRecords(res.data.pagination.total);
        setSelectedIds([]);
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to load messages');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, perPage, searchTerm, statusFilter]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  const openMessage = async (msg) => {
    setViewing(msg);
    setLoadingView(true);
    try {
      const res = await contactMessageAPI.getMessage(msg.id);
      setViewing(res.data.message);
      if (!msg.is_read) {
        // Opening marks it read on the server; reflect that in the list without reloading.
        setMessages((list) => list.map((m) => (m.id === msg.id ? { ...m, is_read: true } : m)));
        setCounts((c) => ({ ...c, unread: Math.max(0, c.unread - 1) }));
      }
    } catch (e) {
      console.error(e);
      toast.error('Could not open this message');
      setViewing(null);
    } finally {
      setLoadingView(false);
    }
  };

  const toggleRead = async (msg) => {
    try {
      await contactMessageAPI.setRead(msg.id, !msg.is_read);
      toast.success(msg.is_read ? 'Marked as unread' : 'Marked as read');
      if (viewing?.id === msg.id) setViewing(null);
      fetchMessages();
    } catch (e) {
      console.error(e);
      toast.error('Update failed');
    }
  };

  const requestDelete = (ids) => {
    const idsArr = Array.isArray(ids) ? ids : [ids];
    setConfirmState({
      open: true,
      ids: idsArr,
      message: idsArr.length === 1 ? 'Delete this message? This cannot be undone.' : `Delete ${idsArr.length} messages? This cannot be undone.`,
      confirming: false,
    });
  };

  const confirmDelete = async () => {
    const { ids } = confirmState;
    setConfirmState((s) => ({ ...s, confirming: true }));
    try {
      const res = ids.length === 1 ? await contactMessageAPI.deleteMessage(ids[0]) : await contactMessageAPI.bulkDeleteMessages(ids);
      if (res.status) {
        toast.success(ids.length === 1 ? 'Message deleted' : `${ids.length} messages deleted`);
        if (viewing && ids.includes(viewing.id)) setViewing(null);
        fetchMessages();
      } else {
        toast.error('Delete failed');
      }
    } catch (e) {
      console.error(e);
      toast.error('Delete failed');
    } finally {
      setConfirmState({ open: false, ids: [], message: '', confirming: false });
    }
  };

  const toggleSelectAll = () => setSelectedIds(selectedIds.length === messages.length ? [] : messages.map((m) => m.id));
  const toggleSelect = (id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const replyLink = (msg) => `mailto:${msg.email}?subject=${encodeURIComponent('Re: Your message to AINET')}`;

  const tabs = [
    { value: '', label: 'All', count: counts.all },
    { value: 'unread', label: 'Unread', count: counts.unread },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Contact Messages</h1>
          <p className="text-sm text-gray-600">Messages sent from the website's Contact Us page</p>
        </div>
        <button
          onClick={() => selectedIds.length && requestDelete(selectedIds)}
          disabled={!selectedIds.length}
          className={`inline-flex items-center gap-2 self-start rounded px-3 py-2 text-sm text-white ${selectedIds.length ? 'bg-red-600 hover:bg-red-700' : 'cursor-not-allowed bg-red-400'}`}
        >
          <Trash2 size={16} />
          Delete selected{selectedIds.length ? ` (${selectedIds.length})` : ''}
        </button>
      </div>

      <div className="rounded-lg bg-white p-4 shadow">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1" role="tablist" aria-label="Filter messages">
            {tabs.map((tab) => (
              <button
                key={tab.label}
                role="tab"
                aria-selected={statusFilter === tab.value}
                onClick={() => { setStatusFilter(tab.value); setCurrentPage(1); }}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${statusFilter === tab.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
              >
                {tab.label} <span className={`ml-1 text-xs ${tab.value === 'unread' && tab.count ? 'rounded-full bg-teal-600 px-1.5 py-0.5 text-white' : 'text-gray-500'}`}>{tab.count}</span>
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
                placeholder="Search name, email, phone, text..."
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                aria-label="Search messages"
              />
            </div>
            <select
              value={perPage}
              onChange={(e) => { setPerPage(Number(e.target.value)); setCurrentPage(1); }}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
              aria-label="Messages per page"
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
                <th className="w-10 px-4 py-3">
                  <input type="checkbox" aria-label="Select all" checked={messages.length > 0 && selectedIds.length === messages.length} onChange={toggleSelectAll} />
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">From</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Message</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Received</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {isLoading && messages.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500"><Loader2 size={18} className="mr-2 inline animate-spin" />Loading messages...</td></tr>
              ) : messages.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-600">{searchTerm || statusFilter ? 'No messages match these filters.' : 'No messages yet.'}</td></tr>
              ) : messages.map((m) => (
                <tr key={m.id} className={`${m.is_read ? '' : 'bg-teal-50/40'} hover:bg-gray-50 ${isLoading ? 'opacity-60' : ''}`}>
                  <td className="px-4 py-3 align-top">
                    <input type="checkbox" aria-label={`Select message from ${m.name}`} checked={selectedIds.includes(m.id)} onChange={() => toggleSelect(m.id)} />
                  </td>
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-start gap-2">
                      {!m.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-teal-600" aria-label="Unread" />}
                      <div>
                        <p className={`text-sm ${m.is_read ? 'text-gray-800' : 'font-semibold text-gray-900'}`}>{m.name}</p>
                        <p className="text-xs text-gray-500">{m.email}</p>
                        <p className="text-xs text-gray-500">{m.mobile}</p>
                      </div>
                    </div>
                  </td>
                  <td className="max-w-md px-4 py-3 align-top">
                    <button onClick={() => openMessage(m)} className={`line-clamp-2 text-left text-sm hover:text-teal-700 ${m.is_read ? 'text-gray-600' : 'font-medium text-gray-900'}`}>
                      {m.message}
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-top text-sm text-gray-600">{formatDateTime(m.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3 align-top text-sm">
                    <div className="flex items-center gap-2">
                      <button onClick={() => openMessage(m)} className="rounded bg-gray-100 px-3 py-1.5 text-xs hover:bg-gray-200">View</button>
                      <button onClick={() => toggleRead(m)} className="rounded p-1.5 text-gray-500 hover:bg-gray-100" title={m.is_read ? 'Mark as unread' : 'Mark as read'} aria-label={m.is_read ? 'Mark as unread' : 'Mark as read'}>
                        {m.is_read ? <Mail size={15} /> : <MailOpen size={15} />}
                      </button>
                      <button onClick={() => requestDelete(m.id)} className="rounded bg-red-50 px-3 py-1.5 text-xs text-red-700 hover:bg-red-100">Delete</button>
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

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="contact-message-title" onClick={() => setViewing(null)}>
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
              <div>
                <h3 id="contact-message-title" className="text-lg font-semibold text-gray-900">{viewing.name}</h3>
                <p className="text-xs text-gray-500">{formatDateTime(viewing.created_at)}</p>
              </div>
              <button onClick={() => setViewing(null)} className="rounded p-1 text-gray-500 hover:bg-gray-100" aria-label="Close"><X size={20} /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="flex flex-wrap gap-3 text-sm">
                <a href={`mailto:${viewing.email}`} className="inline-flex items-center gap-1.5 text-teal-700 hover:underline"><Mail size={15} />{viewing.email}</a>
                <a href={`tel:${viewing.mobile}`} className="inline-flex items-center gap-1.5 text-teal-700 hover:underline"><Phone size={15} />{viewing.mobile}</a>
              </div>
              {loadingView && !viewing.message ? (
                <p className="text-sm text-gray-500"><Loader2 size={16} className="mr-2 inline animate-spin" />Loading...</p>
              ) : (
                <p className="whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-4 text-sm leading-relaxed text-gray-800">{viewing.message}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3">
              <div className="flex gap-2">
                <button onClick={() => toggleRead({ ...viewing, is_read: true })} className="inline-flex items-center gap-1.5 rounded bg-gray-100 px-3 py-2 text-sm hover:bg-gray-200">
                  <Mail size={15} /> Mark as unread
                </button>
                <button onClick={() => requestDelete(viewing.id)} className="inline-flex items-center gap-1.5 rounded bg-red-50 px-3 py-2 text-sm text-red-700 hover:bg-red-100">
                  <Trash2 size={15} /> Delete
                </button>
              </div>
              <a href={replyLink(viewing)} className="inline-flex items-center gap-2 rounded bg-teal-600 px-4 py-2 text-sm text-white hover:bg-teal-700">
                <Reply size={15} /> Reply by email
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContactMessages;
