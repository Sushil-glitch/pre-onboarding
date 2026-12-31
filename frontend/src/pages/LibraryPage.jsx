import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Folder,
  FolderOpen,
  FileText,
  Video,
  Image as ImageIcon,
  Headphones,
  StickyNote,
  ExternalLink,
  Search,
  Upload,
  Plus,
  Pencil,
  Trash2,
  X,
  FolderPlus,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Loader } from '../components/Loader';

const FILE_TYPES = ['ALL', 'PDF', 'VIDEO', 'NOTE', 'IMAGE', 'AUDIO'];

function formatSize(bytes) {
  const n = Number(bytes || 0);
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

function TypeIcon({ type }) {
  switch (type) {
    case 'PDF':
      return <FileText className="h-4 w-4 text-rose-600 shrink-0" />;
    case 'VIDEO':
      return <Video className="h-4 w-4 text-violet-600 shrink-0" />;
    case 'IMAGE':
      return <ImageIcon className="h-4 w-4 text-sky-600 shrink-0" />;
    case 'AUDIO':
      return <Headphones className="h-4 w-4 text-amber-600 shrink-0" />;
    default:
      return <StickyNote className="h-4 w-4 text-teal-600 shrink-0" />;
  }
}

export function LibraryPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(user.role);
  const canDelete = ['SUPER_ADMIN', 'HR'].includes(user.role);

  const [folders, setFolders] = useState([]);
  const [totalAllFiles, setTotalAllFiles] = useState(0);
  const [files, setFiles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [selectedFolder, setSelectedFolder] = useState('ALL');
  const [expanded, setExpanded] = useState({});
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loadingFolders, setLoadingFolders] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(true);

  const [preview, setPreview] = useState(null);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [folderForm, setFolderForm] = useState({ name: '', description: '', parentId: '' });
  const [editModal, setEditModal] = useState(null);
  const [fileForm, setFileForm] = useState({ title: '', description: '', type: 'PDF', folderId: '', fileUrl: '', file: null });
  const [saving, setSaving] = useState(false);

  const loadFolders = useCallback(async () => {
    setLoadingFolders(true);
    try {
      const res = await api.get('/library/folders');
      setFolders(res.data?.folders || []);
      setTotalAllFiles(res.data?.totalFiles || 0);
    } catch (err) {
      toast(err.message || 'Failed to load folders', 'error');
    } finally {
      setLoadingFolders(false);
    }
  }, [toast]);

  const loadFiles = useCallback(async () => {
    setLoadingFiles(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '24' });
      if (selectedFolder !== 'ALL') params.set('folderId', selectedFolder);
      if (typeFilter !== 'ALL') params.set('type', typeFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await api.get(`/library/files?${params.toString()}`);
      setFiles(res.data?.files || []);
      setPagination(res.data?.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      toast(err.message || 'Failed to load files', 'error');
    } finally {
      setLoadingFiles(false);
    }
  }, [page, selectedFolder, typeFilter, search, toast]);

  useEffect(() => {
    loadFolders();
  }, [loadFolders]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const tree = useMemo(() => {
    const childrenByParent = {};
    for (const f of folders) {
      const p = f.parentId || 'ROOT';
      if (!childrenByParent[p]) childrenByParent[p] = [];
      childrenByParent[p].push(f);
    }
    return childrenByParent;
  }, [folders]);

  const resolveUrl = (u) => {
    if (!u) return '#';
    if (u.startsWith('http')) return u;
    const apiBase =
      import.meta.env.VITE_API_URL ||
      (import.meta.env.PROD ? 'https://pre-onboarding.onrender.com/api/v1' : 'http://localhost:5000/api/v1');
    return apiBase.replace(/\/api\/v1\/?$/, '') + u;
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/library/folders', {
        name: folderForm.name.trim(),
        description: folderForm.description.trim() || null,
        parentId: folderForm.parentId || null,
      });
      toast('Folder created');
      setShowFolderModal(false);
      setFolderForm({ name: '', description: '', parentId: '' });
      loadFolders();
    } catch (err) {
      toast(err.message || 'Failed to create folder', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let finalUrl = fileForm.fileUrl.trim();
      let finalSize = 0;

      if (fileForm.file) {
        const fd = new FormData();
        fd.append('file', fileForm.file);
        const up = await api.post('/library/upload', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        finalUrl = up.data.url;
        finalSize = up.data.size || 0;
      }

      if (!finalUrl) throw new Error('Upload a file or paste a valid file URL.');

      if (editModal === 'NEW') {
        await api.post('/library/files', {
          folderId: fileForm.folderId,
          title: fileForm.title.trim(),
          description: fileForm.description.trim() || null,
          type: fileForm.type,
          fileUrl: finalUrl,
          fileSize: finalSize,
        });
        toast('File added to library');
      } else {
        await api.patch(`/library/files/${editModal.id}`, {
          folderId: fileForm.folderId,
          title: fileForm.title.trim(),
          description: fileForm.description.trim() || null,
          type: fileForm.type,
          fileUrl: finalUrl,
          ...(finalSize ? { fileSize: finalSize } : {}),
        });
        toast('File updated (version incremented if replaced)');
      }

      setEditModal(null);
      loadFolders();
      loadFiles();
    } catch (err) {
      toast(err.message || 'Failed to save file', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFile = async (f) => {
    if (!window.confirm(`Delete "${f.title}" from the library?`)) return;
    try {
      await api.delete(`/library/files/${f.id}`);
      toast('File removed');
      loadFolders();
      loadFiles();
    } catch (err) {
      toast(err.message || 'Delete failed', 'error');
    }
  };

  const renderFolderBranch = (parentId = 'ROOT', depth = 0) => {
    const items = tree[parentId] || [];
    return items.map((f) => {
      const hasKids = (tree[f.id] || []).length > 0;
      const isOpen = Boolean(expanded[f.id]);
      const isActive = selectedFolder === f.id;
      return (
        <div key={f.id}>
          <button
            type="button"
            onClick={() => {
              setSelectedFolder(f.id);
              setPage(1);
              if (hasKids) setExpanded((prev) => ({ ...prev, [f.id]: !prev[f.id] }));
            }}
            style={{ paddingLeft: `${10 + depth * 14}px` }}
            className={`w-full pr-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 text-left transition-colors ${
              isActive ? 'bg-slate-900 text-white font-medium' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              {isOpen || isActive ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-teal-500" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
              <span className="truncate">{f.name}</span>
            </span>
            <span className={`text-[10px] shrink-0 ${isActive ? 'text-slate-300' : 'text-slate-400'}`}>
              {f.totalFileCount}
            </span>
          </button>
          {hasKids && isOpen && <div>{renderFolderBranch(f.id, depth + 1)}</div>}
        </div>
      );
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">SOP &amp; File Library</h1>
          <p className="text-xs text-slate-500">
            Imported company SOPs, policies, role-wise guides, KTs, and calling workflows ({totalAllFiles} files across {folders.length} folders).
          </p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFolderModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              New Folder
            </button>
            <button
              type="button"
              onClick={() => {
                setFileForm({
                  title: '',
                  description: '',
                  type: 'PDF',
                  folderId: selectedFolder !== 'ALL' ? selectedFolder : folders[0]?.id || '',
                  fileUrl: '',
                  file: null,
                });
                setEditModal('NEW');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 hover:bg-slate-800 text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Add / Upload File
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-start">
        {/* Folder Tree */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1 max-h-[72vh] overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              setSelectedFolder('ALL');
              setPage(1);
            }}
            className={`w-full px-2.5 py-2 rounded-md text-xs flex items-center justify-between transition-colors ${
              selectedFolder === 'ALL' ? 'bg-slate-900 text-white font-medium' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2">
              <FolderOpen className="h-3.5 w-3.5 text-teal-400" />
              All Imported Files
            </span>
            <span className={`text-[10px] ${selectedFolder === 'ALL' ? 'text-slate-300' : 'text-slate-400'}`}>
              {totalAllFiles}
            </span>
          </button>
          {loadingFolders ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading folders...</div>
          ) : (
            renderFolderBranch('ROOT', 0)
          )}
        </div>

        {/* Files Area */}
        <div className="lg:col-span-3 space-y-3">
          <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row gap-2.5 sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {FILE_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border ${
                    typeFilter === t
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search SOPs, PDFs, folders..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {loadingFiles ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 flex justify-center">
              <Loader label="Loading files..." />
            </div>
          ) : files.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-xs text-slate-500">
              No files match the current folder or filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {files.map((f) => {
                const url = resolveUrl(f.fileUrl);
                return (
                  <div key={f.id} className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col justify-between gap-2.5 hover:border-teal-300 transition-colors">
                    <div className="flex items-start gap-2.5">
                      <div className="p-2 rounded-md bg-slate-50 border border-slate-100">
                        <TypeIcon type={f.type} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-xs font-semibold text-slate-900 leading-snug line-clamp-2">{f.title}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {f.folder?.name || 'General'} {f.fileSize ? `· ${formatSize(f.fileSize)}` : ''} {f.version > 1 ? `· v${f.version}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreview({ ...f, resolvedUrl: url })}
                          className="px-2.5 py-1 text-[11px] font-medium rounded bg-slate-900 hover:bg-slate-800 text-white"
                        >
                          Preview
                        </button>
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setFileForm({
                                title: f.title,
                                description: f.description || '',
                                type: f.type,
                                folderId: f.folderId,
                                fileUrl: f.fileUrl,
                                file: null,
                              });
                              setEditModal(f);
                            }}
                            title="Update or replace PDF/file"
                            className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-600"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteFile(f)}
                              title="Delete file"
                              className="p-1.5 rounded border border-rose-200 hover:bg-rose-50 text-rose-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {pagination.pages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
              <span>Page {pagination.page} of {pagination.pages} ({pagination.total} files)</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 truncate">{preview.title}</h3>
                <p className="text-[11px] text-slate-500">{preview.folder?.name} · {preview.type}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a href={preview.resolvedUrl} target="_blank" rel="noreferrer" className="px-2.5 py-1 text-xs rounded border border-slate-300 hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1">
                  Open in tab <ExternalLink className="h-3 w-3" />
                </a>
                <button type="button" onClick={() => setPreview(null)} className="p-1 text-slate-500 hover:text-slate-900">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-50 p-2 min-h-[60vh] overflow-auto flex items-center justify-center">
              {preview.type === 'VIDEO' ? (
                <video controls preload="metadata" src={preview.resolvedUrl} className="max-h-[72vh] w-full rounded bg-black" />
              ) : preview.type === 'AUDIO' ? (
                <audio controls src={preview.resolvedUrl} className="w-full max-w-md" />
              ) : preview.type === 'IMAGE' ? (
                <img src={preview.resolvedUrl} alt={preview.title} className="max-h-[72vh] object-contain rounded" />
              ) : (
                <iframe title={preview.title} src={preview.resolvedUrl} className="w-full h-[72vh] rounded bg-white border border-slate-200" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {showFolderModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleCreateFolder} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-md space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Create Library Folder</h3>
            <input required placeholder="Folder Name" value={folderForm.name} onChange={(e) => setFolderForm({ ...folderForm, name: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md" />
            <select value={folderForm.parentId} onChange={(e) => setFolderForm({ ...folderForm, parentId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md">
              <option value="">Top-Level Folder</option>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <textarea rows={2} placeholder="Description (optional)" value={folderForm.description} onChange={(e) => setFolderForm({ ...folderForm, description: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowFolderModal(false)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">Cancel</button>
              <button type="submit" disabled={saving} className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded-md disabled:opacity-50">{saving ? 'Creating...' : 'Create Folder'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Replace File Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleSaveFile} className="bg-white rounded-lg border border-slate-200 p-5 w-full max-w-lg space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              {editModal === 'NEW' ? 'Add / Upload Library File' : `Update / Replace — ${editModal.title}`}
            </h3>
            <input required placeholder="File Title" value={fileForm.title} onChange={(e) => setFileForm({ ...fileForm, title: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md" />
            <div className="grid grid-cols-2 gap-2.5">
              <select required value={fileForm.folderId} onChange={(e) => setFileForm({ ...fileForm, folderId: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-md">
                {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <select value={fileForm.type} onChange={(e) => setFileForm({ ...fileForm, type: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-md">
                {FILE_TYPES.filter((t) => t !== 'ALL').map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1 flex items-center gap-1">
                <Upload className="h-3 w-3" /> Upload replacement PDF / file (optional)
              </label>
              <input type="file" onChange={(e) => setFileForm({ ...fileForm, file: e.target.files?.[0] || null })} className="w-full text-xs text-slate-600 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border file:border-slate-300 file:bg-slate-50" />
            </div>
            <input placeholder="Or paste permanent HTTPS file URL" value={fileForm.fileUrl} onChange={(e) => setFileForm({ ...fileForm, fileUrl: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md" />
            <textarea rows={2} placeholder="Description (optional)" value={fileForm.description} onChange={(e) => setFileForm({ ...fileForm, description: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md" />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditModal(null)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md">Cancel</button>
              <button type="submit" disabled={saving} className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded-md disabled:opacity-50">{saving ? 'Saving...' : 'Save File'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
