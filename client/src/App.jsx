import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  FileText,
  Folder as FolderIcon,
  FolderPlus,
  Headphones,
  Keyboard,
  LoaderCircle,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { api } from './lib/api.js';

const fontOptions = [
  { name: 'Courier Prime', label: 'Courier Prime' },
  { name: 'Special Elite', label: 'Special Elite' },
  { name: 'Georgia', label: 'Georgia' },
  { name: 'Arial', label: 'Arial' },
];
const alignments = [
  { value: 'left', label: 'Align left', Icon: AlignLeft },
  { value: 'center', label: 'Align center', Icon: AlignCenter },
  { value: 'right', label: 'Align right', Icon: AlignRight },
  { value: 'justify', label: 'Justify', Icon: AlignJustify },
];

function formatDate(date) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(date));
}

function App() {
  const [scripts, setScripts] = useState([]);
  const [folders, setFolders] = useState([]);
  const [activeFolder, setActiveFolder] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState('saved');
  const [dark, setDark] = useState(() => localStorage.getItem('scriptwriter-theme') === 'dark');
  const [sound, setSound] = useState(() => localStorage.getItem('scriptwriter-sound') !== 'off');
  const [collapsed, setCollapsed] = useState(false);
  const [folderDialog, setFolderDialog] = useState(false);
  const [folderName, setFolderName] = useState('');
  const audioContext = useRef(null);
  const keyBuffers = useRef({});
  const titleRef = useRef(null);
  const searchInputRef = useRef(null);
  const createScriptRef = useRef(null);
  const saveTimers = useRef(new Map());
  const pendingSaves = useRef(new Map());
  const savingScripts = useRef(new Set());

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [scriptList, folderList] = await Promise.all([api.getScripts(), api.getFolders()]);
      setScripts(scriptList);
      setFolders(folderList);
      setSelectedId((currentId) =>
        scriptList.some((script) => script._id === currentId) ? currentId : scriptList[0]?._id ?? null,
      );
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('scriptwriter-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem('scriptwriter-sound', sound ? 'on' : 'off');
  }, [sound]);

  useEffect(() => {
    async function loadTypewriterSounds() {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioContext.current ??= new AudioContextClass();
      const context = audioContext.current;
      await Promise.all([
        fetch('/typewriter-key.wav')
          .then((response) => response.arrayBuffer())
          .then((data) => context.decodeAudioData(data))
          .then((buffer) => { keyBuffers.current.key = buffer; }),
        fetch('/typewriter-return.wav')
          .then((response) => response.arrayBuffer())
          .then((data) => context.decodeAudioData(data))
          .then((buffer) => { keyBuffers.current.return = buffer; }),
      ]);
    }
    loadTypewriterSounds().catch(() => {});
  }, []);

  const selectedScript = scripts.find((script) => script._id === selectedId) || null;
  const visibleScripts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return scripts.filter((script) => {
      const inFolder =
        activeFolder === 'all' ||
        (activeFolder === 'unfiled' ? !script.folder : script.folder?._id === activeFolder);
      const matches = !normalizedQuery || `${script.title} ${script.content}`.toLowerCase().includes(normalizedQuery);
      return inFolder && matches;
    });
  }, [activeFolder, query, scripts]);

  useEffect(() => {
    if (selectedId && !visibleScripts.some((script) => script._id === selectedId) && !query) {
      setSelectedId(visibleScripts[0]?._id ?? null);
    }
  }, [query, selectedId, visibleScripts]);

  async function flushScriptUpdates(scriptId) {
    if (savingScripts.current.has(scriptId) || !pendingSaves.current.has(scriptId)) return;
    savingScripts.current.add(scriptId);
    const updatesToSave = pendingSaves.current.get(scriptId);
    pendingSaves.current.delete(scriptId);
    let failed = false;
    try {
      const updated = await api.updateScript(scriptId, updatesToSave);
      setScripts((current) =>
        current.map((script) =>
          script._id === updated._id
            ? { ...updated, ...(pendingSaves.current.get(scriptId) || {}) }
            : script,
        ),
      );
      if (selectedId === scriptId && !pendingSaves.current.has(scriptId)) setSaveState('saved');
    } catch (saveError) {
      pendingSaves.current.set(scriptId, {
        ...updatesToSave,
        ...(pendingSaves.current.get(scriptId) || {}),
      });
      setError(saveError.message);
      if (selectedId === scriptId) setSaveState('error');
      failed = true;
    } finally {
      savingScripts.current.delete(scriptId);
      if (!failed && pendingSaves.current.has(scriptId)) {
        window.setTimeout(() => flushScriptUpdates(scriptId), 0);
      }
    }
  }

  function updateSelected(updates) {
    if (!selectedScript) return;
    setSaveState('saving');
    setScripts((current) =>
      current.map((script) =>
        script._id === selectedScript._id ? { ...script, ...updates } : script,
      ),
    );
    const scriptId = selectedScript._id;
    pendingSaves.current.set(scriptId, {
      ...(pendingSaves.current.get(scriptId) || {}),
      ...updates,
    });
    window.clearTimeout(saveTimers.current.get(scriptId));
    saveTimers.current.set(scriptId, window.setTimeout(() => flushScriptUpdates(scriptId), 550));
  }

  async function createScript() {
    setBusy(true);
    setError('');
    try {
      const script = await api.createScript();
      setScripts((current) => [script, ...current]);
      setSelectedId(script._id);
      setActiveFolder('all');
      setQuery('');
      window.setTimeout(() => titleRef.current?.focus(), 0);
    } catch (createError) {
      setError(createError.message);
    } finally {
      setBusy(false);
    }
  }

  createScriptRef.current = createScript;

  useEffect(() => {
    function handleShortcut(event) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        createScriptRef.current?.();
      } else if (event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  async function createFolder(event) {
    event.preventDefault();
    const name = folderName.trim();
    if (!name) return;
    setBusy(true);
    setError('');
    try {
      const folder = await api.createFolder(name);
      setFolders((current) => [...current, folder].sort((first, second) => first.name.localeCompare(second.name)));
      setActiveFolder(folder._id);
      setFolderName('');
      setFolderDialog(false);
    } catch (createError) {
      setError(createError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteSelected() {
    if (!selectedScript || !window.confirm(`Delete “${selectedScript.title || 'Untitled script'}”?`)) return;
    setError('');
    try {
      await api.deleteScript(selectedScript._id);
      const remaining = scripts.filter((script) => script._id !== selectedScript._id);
      setScripts(remaining);
      setSelectedId(remaining[0]?._id ?? null);
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  async function deleteFolder(folder) {
    if (!window.confirm(`Delete the “${folder.name}” folder? Scripts inside will be kept.`)) return;
    try {
      await api.deleteFolder(folder._id);
      setFolders((current) => current.filter((item) => item._id !== folder._id));
      setScripts((current) =>
        current.map((script) =>
          script.folder?._id === folder._id ? { ...script, folder: null } : script,
        ),
      );
      if (activeFolder === folder._id) setActiveFolder('all');
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  function playKeySound(event) {
    if (!sound) return;
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      !(event.key.length === 1 || event.key === 'Enter' || event.key === 'Backspace')
    ) {
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioContext.current ??= new AudioContextClass();
    const context = audioContext.current;
    if (context.state === 'suspended') context.resume();
    const buffer = keyBuffers.current[event.key === 'Enter' ? 'return' : 'key'];
    if (!buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = event.key === 'Backspace' ? 0.88 : 0.94 + Math.random() * 0.12;
    const volume = context.createGain();
    volume.gain.value = event.key === 'Enter' ? 0.9 : 0.72;
    source.connect(volume);
    volume.connect(context.destination);
    source.start();
  }

  const wordCount = selectedScript?.content.trim() ? selectedScript.content.trim().split(/\s+/).length : 0;
  const pageCount = Math.max(1, Math.ceil(wordCount / 250));
  const saveLabel = saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Not saved' : 'All changes saved';

  return (
    <main className="app-shell">
      <aside className={`sidebar ${collapsed ? 'sidebar--collapsed' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><PenLine size={17} strokeWidth={2.1} /></div>
          {!collapsed && <div className="brand-name">scriptwriter<span>.</span></div>}
          <button className="icon-button sidebar-toggle" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>

        {!collapsed && (
          <>
            <button className="new-script-button" onClick={createScript} disabled={busy}>
              <FilePlus2 size={16} />
              <span>New script</span>
              <span className="shortcut">⌘ N</span>
            </button>
            <div className="sidebar-label">YOUR LIBRARY</div>
            <nav className="library-nav" aria-label="Script library">
              <button className={`nav-item ${activeFolder === 'all' ? 'nav-item--active' : ''}`} onClick={() => setActiveFolder('all')}>
                <BookOpen size={16} /><span>All scripts</span><span className="nav-count">{scripts.length}</span>
              </button>
              <button className={`nav-item ${activeFolder === 'unfiled' ? 'nav-item--active' : ''}`} onClick={() => setActiveFolder('unfiled')}>
                <FileText size={16} /><span>Unfiled</span><span className="nav-count">{scripts.filter((script) => !script.folder).length}</span>
              </button>
            </nav>

            <div className="folder-heading">
              <div className="sidebar-label">FOLDERS</div>
              <button className="icon-button tiny-button" aria-label="Create folder" onClick={() => setFolderDialog(true)}><Plus size={16} /></button>
            </div>
            <nav className="library-nav folder-list" aria-label="Folders">
              {folders.map((folder) => (
                <div className={`folder-item ${activeFolder === folder._id ? 'nav-item--active' : ''}`} key={folder._id}>
                  <button className="nav-item" onClick={() => setActiveFolder(folder._id)}>
                    <FolderIcon size={16} /><span>{folder.name}</span>
                    <span className="nav-count">{scripts.filter((script) => script.folder?._id === folder._id).length}</span>
                  </button>
                  <button className="folder-delete icon-button" onClick={() => deleteFolder(folder)} aria-label={`Delete ${folder.name} folder`}><Trash2 size={14} /></button>
                </div>
              ))}
              {folders.length === 0 && <p className="empty-folders">A little folder for every kind of story.</p>}
            </nav>

            <div className="sidebar-bottom">
              <div className="quiet-note"><span className="note-spark">✳</span><p>Make room for<br />a good story.</p></div>
              <button className="theme-switch" onClick={() => setDark(!dark)}>
                <span className="theme-icon">{dark ? <Moon size={16} /> : <Sun size={16} />}</span>
                <span>{dark ? 'Night mode' : 'Daylight'}</span>
                <span className={`switch ${dark ? 'switch--on' : ''}`}><span /></span>
              </button>
            </div>
          </>
        )}
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>{activeFolder === 'all' || activeFolder === 'unfiled' ? 'Library' : folders.find((folder) => folder._id === activeFolder)?.name || 'Library'}</span>
            {selectedScript && <><ChevronRight size={14} /><span className="breadcrumb-current">{selectedScript.title || 'Untitled script'}</span></>}
          </div>
          <div className="topbar-actions">
            <div className="save-indicator">
              {saveState === 'saving' ? <LoaderCircle className="spinning" size={14} /> : <span className={`save-dot ${saveState === 'error' ? 'save-dot--error' : ''}`} />}
              <span>{saveLabel}</span>
            </div>
            <span className="topbar-divider" />
            <button className={`icon-button sound-toggle ${sound ? 'sound-toggle--active' : ''}`} onClick={() => setSound(!sound)} title={sound ? 'Turn typewriter sounds off' : 'Turn typewriter sounds on'} aria-label={sound ? 'Turn typewriter sounds off' : 'Turn typewriter sounds on'}>
              <Headphones size={18} />
            </button>
            <button className="avatar" title="Local workspace, no account required">S</button>
          </div>
        </header>

        {error && <div className="error-banner" role="alert"><span>{error}</span><button className="icon-button" onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button><button className="retry-button" onClick={loadWorkspace}>Retry</button></div>}

        <div className="main-content">
          {!selectedScript ? (
            <section className="library-view">
              <div className="library-header">
                <div>
                  <div className="eyebrow"><span className="eyebrow-line" />YOUR LITTLE CORNER</div>
                  <h1>{activeFolder === 'all' ? 'The story starts here.' : activeFolder === 'unfiled' ? 'Unfiled stories.' : `${folders.find((folder) => folder._id === activeFolder)?.name || 'Your folder'}.`}</h1>
                  <p className="library-subtitle">{scripts.length ? 'Pick up where you left off, or begin something new.' : 'A quiet place for the stories only you can tell.'}</p>
                </div>
                <button className="primary-button" onClick={createScript} disabled={busy}><Plus size={17} />New script</button>
              </div>

              <div className="library-tools">
                <div className="script-total"><span>{visibleScripts.length.toString().padStart(2, '0')}</span> {visibleScripts.length === 1 ? 'script' : 'scripts'}</div>
                <label className="search-box"><Search size={16} /><input ref={searchInputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a story..." aria-label="Search scripts" /><span className="search-key">⌘ K</span></label>
              </div>

              {loading ? (
                <div className="loading-state"><LoaderCircle className="spinning" size={24} /><span>Opening your desk…</span></div>
              ) : visibleScripts.length ? (
                <div className="script-grid">
                  {visibleScripts.map((script, index) => (
                    <button className={`script-card script-card--tone-${index % 4}`} key={script._id} onClick={() => setSelectedId(script._id)}>
                      <div className="card-topline"><span className="card-type"><FileText size={14} /> SCREENPLAY</span><MoreHorizontal size={18} /></div>
                      <h2>{script.title || 'Untitled script'}</h2>
                      <p>{script.content?.trim().replace(/\s+/g, ' ').slice(0, 105) || 'Every story begins with a blank page…'}</p>
                      <div className="card-footer">
                        <span className="folder-tag"><FolderIcon size={13} />{script.folder?.name || 'Unfiled'}</span>
                        <span>{formatDate(script.updatedAt)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-illustration"><div className="empty-page"><span /><span /><span /></div><PenLine size={25} /></div>
                  <h2>{query ? 'No stories found.' : 'A blank page, full of possibility.'}</h2>
                  <p>{query ? 'Try another title or a different search.' : 'Give your next idea a home. You can change the title whenever it finds its feet.'}</p>
                  {!query && <button className="text-button" onClick={createScript}>Write your first script <ArrowUp size={15} /></button>}
                </div>
              )}
              <footer className="library-footer"><span>Made for daydreamers &amp; deadline chasers</span><span>Take your time. The good stuff does.</span></footer>
            </section>
          ) : (
            <section className="editor-view">
              <div className="editor-heading">
                <div className="editor-heading-left">
                  <button className="back-button" onClick={() => setSelectedId(null)}><ChevronLeft size={16} /> <span>Library</span></button>
                  <span className="heading-divider" />
                  <input
                    ref={titleRef}
                    className="title-input"
                    value={selectedScript.title}
                    maxLength={120}
                    aria-label="Script title"
                    onKeyDown={playKeySound}
                    onChange={(event) => updateSelected({ title: event.target.value })}
                  />
                  <span className="title-edit"><PenLine size={13} /></span>
                </div>
                <button className="icon-button delete-script" onClick={deleteSelected} title="Delete script" aria-label="Delete script"><Trash2 size={17} /></button>
              </div>

              <div className="editor-meta">
                <label className="folder-select"><FolderIcon size={14} /><select aria-label="Move script to folder" value={selectedScript.folder?._id || ''} onChange={(event) => updateSelected({ folder: event.target.value || null })}><option value="">Unfiled</option>{folders.map((folder) => <option value={folder._id} key={folder._id}>{folder.name}</option>)}</select><ChevronDown size={13} /></label>
                <span className="meta-dot" /><span>Edited {formatDate(selectedScript.updatedAt)}</span>
              </div>

              <div className="editor-tools">
                <div className="format-tools">
                  <label className="font-picker"><select value={selectedScript.font} onChange={(event) => updateSelected({ font: event.target.value })} aria-label="Font family">{fontOptions.map((font) => <option value={font.name} key={font.name}>{font.label}</option>)}</select><ChevronDown size={13} /></label>
                  <span className="tool-divider" />
                  <label className="size-picker" aria-label="Font size"><button className="size-step" onClick={() => updateSelected({ fontSize: Math.max(12, selectedScript.fontSize - 1) })} disabled={selectedScript.fontSize <= 12}><ArrowDown size={13} /></button><span>{selectedScript.fontSize}</span><button className="size-step" onClick={() => updateSelected({ fontSize: Math.min(24, selectedScript.fontSize + 1) })} disabled={selectedScript.fontSize >= 24}><ArrowUp size={13} /></button></label>
                  <span className="tool-divider" />
                  <div className="alignment-picker" aria-label="Text alignment">{alignments.map(({ value, label, Icon }) => <button className={`alignment-button ${selectedScript.alignment === value ? 'alignment-button--active' : ''}`} key={value} onClick={() => updateSelected({ alignment: value })} title={label} aria-label={label}><Icon size={15} /></button>)}</div>
                </div>
                <div className="typing-hint"><Keyboard size={14} /><span>Find your rhythm</span></div>
              </div>

              <div className="paper-stage">
                <div className="paper">
                  <div className="paper-margin">
                    <span className="margin-dot" /><span className="margin-dot" /><span className="margin-dot" />
                  </div>
                  <div className="paper-content">
                    <div className="paper-header"><span>UNTITLED SCENE</span><span>{pageCount} / {pageCount}</span></div>
                    <textarea
                      className="script-textarea"
                      aria-label="Write your script here"
                      value={selectedScript.content}
                      onChange={(event) => updateSelected({ content: event.target.value })}
                      onKeyDown={playKeySound}
                      placeholder={'FADE IN:\n\n\nStart with a place, a feeling, or a voice. The rest will find its way.'}
                      style={{ fontFamily: selectedScript.font === 'Courier Prime' ? '"Courier Prime", "Courier New", monospace' : selectedScript.font === 'Special Elite' ? '"Special Elite", "Courier New", monospace' : selectedScript.font, fontSize: `${selectedScript.fontSize}px`, textAlign: selectedScript.alignment }}
                      spellCheck="false"
                    />
                    <div className="page-number">{pageCount}</div>
                  </div>
                </div>
              </div>
              <footer className="editor-footer"><span>{wordCount} {wordCount === 1 ? 'word' : 'words'} <span className="footer-dot">·</span> about {pageCount} {pageCount === 1 ? 'page' : 'pages'}</span><span><span className="typewriter-light" /> {sound ? 'Typewriter sound on' : 'Quiet mode'} <button className="sound-footer-button" onClick={() => setSound(!sound)}>{sound ? 'Turn off' : 'Turn on'}</button></span></footer>
            </section>
          )}
        </div>
      </section>

      {folderDialog && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFolderDialog(false); }}>
          <form className="folder-modal" onSubmit={createFolder}>
            <button type="button" className="modal-close icon-button" onClick={() => setFolderDialog(false)} aria-label="Close"><X size={18} /></button>
            <div className="modal-icon"><FolderPlus size={20} /></div>
            <div className="eyebrow"><span className="eyebrow-line" />MAKE A LITTLE SPACE</div>
            <h2>A new folder.</h2>
            <p>Give a collection of stories a name of its own.</p>
            <input autoFocus maxLength={40} value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="e.g. Short films" aria-label="Folder name" />
            <button className="primary-button modal-submit" type="submit" disabled={busy || !folderName.trim()}>{busy ? 'Making folder…' : <><Plus size={16} />Create folder</>}</button>
          </form>
        </div>
      )}
    </main>
  );
}

export default App;
