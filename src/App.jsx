import React, { useEffect, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Activity, AlertCircle, AlertTriangle, ArrowDownToLine, ArrowRight, ArrowUpRight,
  Bot, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp,
  Clock3, Code2, Command, Cpu, FileCode2, FileSearch, FileText, Folder,
  FolderOpen, FolderSearch, Gauge, GitBranch, HardDrive, Home, Info, LayoutDashboard,
LifeBuoy, ListChecks, Menu, MessageSquare, MoreHorizontal, PanelLeftClose, PanelLeftOpen,
  Play, Plus, Search, Send, Settings, ShieldCheck, Sparkles, Terminal,
  Upload, X, Zap, SlidersHorizontal, ExternalLink, Copy, RefreshCw, Wrench
} from 'lucide-react'
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3001'
const navGroups = [
  { label: 'WORKSPACE', items: [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'assistant', label: 'AI Assistant', icon: Bot, tag: 'AI' },
    { id: 'analyzer', label: 'Build Analyzer', icon: AlertTriangle },
    { id: 'inspector', label: 'Project Inspector', icon: FolderOpen },
  ]},
  { label: 'DEVELOPMENT', items: [
    { id: 'build', label: 'Build & Test', icon: Terminal },
    { id: 'docs', label: 'Documentation', icon: BookOpen },
  ]},
  { label: 'PREFERENCES', items: [
    { id: 'settings', label: 'Settings', icon: Settings },
  ]}
]

const sampleFiles = [
  { name: 'src', type: 'folder', detail: 'Source directory' },
  { name: 'include', type: 'folder', detail: 'Header files' },
  { name: 'main.c', type: 'file', detail: 'C source · 2.4 KB', code: true },
  { name: 'buildfile', type: 'file', detail: 'QNX build configuration' },
  { name: 'README.md', type: 'file', detail: 'Project documentation' },
]

const docs = [
  { title: 'QNX SDP 8.0 Quick Start Guide', category: 'Getting started', desc: 'Set up your development environment and build your first application.', time: 'Getting started' },
  { title: 'Building QNX Applications', category: 'Build system', desc: 'Understand build workflows, toolchains and project configuration.', time: 'Build system' },
  { title: 'QNX Neutrino RTOS Concepts', category: 'Fundamentals', desc: 'Explore processes, threads, message passing and real-time concepts.', time: 'Fundamentals' },
  { title: 'Compiler and Linker Reference', category: 'Toolchain', desc: 'Reference material for compiler options and linking workflows.', time: 'Toolchain' },
]

function Logo() {
  return <div className="brand">
    <div className="brand-mark"><span>A</span><i /></div>
    <div><div className="brand-name">ATORIAN</div><div className="brand-sub">QNX DEVELOPER ASSISTANT</div></div>
  </div>
}

function Sidebar({ page, setPage, collapsed, setCollapsed, mobileOpen, setMobileOpen, backendStatus }) {
  return <>
    {mobileOpen && <div className="mobile-scrim" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="sidebar-top">
        <Logo />
      <button
  className="icon-btn collapse-btn"
  onClick={() => setCollapsed(!collapsed)}
  title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
>
  {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
</button>
        <button className="icon-btn mobile-close" onClick={() => setMobileOpen(false)}><X size={18}/></button>
      </div>
      <div className="workspace-switch">
        <div className="workspace-icon"><Code2 size={16}/></div>
        <div className="workspace-meta"><strong>My workspace</strong><span>Personal environment</span></div>
        <ChevronDown size={15} className="muted"/>
      </div>
      <nav className="side-nav">
        {navGroups.map(group => <div className="nav-group" key={group.label}>
          <div className="nav-label">{group.label}</div>
          {group.items.map(item => {
            const Icon = item.icon
            return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => {setPage(item.id); setMobileOpen(false)}}>
              <Icon size={17}/><span>{item.label}</span>{item.tag && <em>{item.tag}</em>}
            </button>
          })}
        </div>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="qnx-status">
  <div className="status-head">
    <span className={`status-dot ${backendStatus === 'online' ? 'green' : 'amber'}`}></span>
    <strong>Local backend</strong>
  </div>
  <div className="status-copy">
    {backendStatus === 'checking'
      ? 'Checking connection...'
      : backendStatus === 'online'
        ? 'Backend connected'
        : 'Backend offline'}
  </div>
  <div className="status-foot">
    <span>API · Port 3001</span>
    <span className="pill pending">
      {backendStatus === 'online' ? 'Online' : backendStatus === 'checking' ? 'Checking' : 'Offline'}
    </span>
  </div>
</div>
        <button className="help-link" onClick={() => setPage('docs')}><LifeBuoy size={16}/> Help & resources</button>
        <div className="user-card">
          <div className="avatar">U</div><div className="user-meta"><strong>Developer</strong><span>Local prototype</span></div><MoreHorizontal size={17} className="muted"/>
        </div>
      </div>
    </aside>
  </>
}

function Topbar({ title, subtitle, setMobileOpen, page, qnxEnvironment }) {
  return <header className="topbar">
    <div className="topbar-left">
      <button className="icon-btn mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={19}/></button>
      <div><div className="breadcrumb">ATORIAN <ChevronRight size={13}/> <span>{title}</span></div><div className="top-subtitle">{subtitle}</div></div>
    </div>
    <div className="topbar-right">
      <div className="environment-chip">
  <span className={`status-dot ${qnxEnvironment?.compiler?.detected ? 'green' : 'amber'}`}></span>
  {qnxEnvironment?.compiler?.detected
    ? 'QNX compiler ready'
    : 'QNX compiler unavailable'}
</div>
      <button className="icon-btn" title="Search" onClick={() => window.dispatchEvent(new Event('atorian-search'))}><Search size={18}/></button>
      <div className="top-avatar">U</div>
    </div>
  </header>
}

function PageHeading({ eyebrow, title, desc, action, actionLabel, onAction }) {
  return <div className="page-heading">
    <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>
    {action && <button className="btn btn-primary" onClick={onAction}>{action === 'plus' ? <Plus size={16}/> : <Play size={15}/>} {actionLabel}</button>}
  </div>
}

function StatCard({ label, value, note, icon: Icon, tone='blue' }) {
  return <div className="stat-card">
    <div className="stat-top"><span>{label}</span><div className={`stat-icon ${tone}`}><Icon size={17}/></div></div>
    <div className="stat-value">{value}</div><div className="stat-note">{note}</div>
  </div>
}

function StatusTag({ children, tone='neutral' }) { return <span className={`tag ${tone}`}><i/> {children}</span> }

function Overview({ setPage, qnxEnvironment }) {
  const [showNotice, setShowNotice] = useState(true)
  return <div className="page-content">
    <PageHeading eyebrow="WORKSPACE OVERVIEW" title="Good to see you." desc="Your QNX development workspace at a glance." action="plus" actionLabel="New analysis" onAction={() => setPage('analyzer')}/>
    {showNotice && <div className="notice-banner"><div className="notice-icon"><Info size={18}/></div><div><strong>Prototype environment</strong>
<p>
  {qnxEnvironment?.compiler?.detected
    ? 'QNX SDP 8.0 compiler detected through Ubuntu 24.04 on WSL2. AI services remain separate.'
    : 'QNX compiler detection is pending. AI services remain separate.'}
</p>
    </div><button className="icon-btn" onClick={() => setShowNotice(false)}><X size={16}/></button></div>}
    <div className="stats-grid">
      <StatCard label="Projects inspected" value="—" note="Connect a project to begin" icon={FolderOpen}/>
      <StatCard label="Builds analyzed" value="—" note="No build logs yet" icon={Activity} tone="violet"/>
      <StatCard label="Issues identified" value="—" note="Awaiting diagnostic data" icon={AlertTriangle} tone="amber"/>
     <StatCard
  label="QNX environment"
  value={
    qnxEnvironment?.compiler?.detected
      ? 'Compiler ready'
      : 'Not detected'
  }
  note={
    qnxEnvironment?.compiler?.detected
      ? 'QNX SDP 8.0 · WSL2'
      : 'QNX compiler unavailable'
  }
  icon={Cpu}
  tone="green"
/>
    </div>
    <div className="overview-grid">
      <section className="panel welcome-panel">
        <div className="panel-kicker"><Sparkles size={15}/> GET STARTED</div>
        <h2>Your development companion<br/>starts here.</h2>
        <p>Use AI-guided explanations and developer tools to understand QNX projects, investigate build issues and learn your way around QNX 8.0.</p>
        <div className="quick-actions">
          <button onClick={() => setPage('assistant')}><span className="quick-icon purple"><Bot size={18}/></span><span><b>Ask the AI assistant</b><small>Explore QNX development questions</small></span><ArrowRight size={16}/></button>
          <button onClick={() => setPage('analyzer')}><span className="quick-icon orange"><AlertTriangle size={18}/></span><span><b>Analyze a build error</b><small>Understand a compiler or build log</small></span><ArrowRight size={16}/></button>
          <button onClick={() => setPage('inspector')}><span className="quick-icon blue"><FolderSearch size={18}/></span><span><b>Inspect a project</b><small>Review files and configuration</small></span><ArrowRight size={16}/></button>
        </div>
      </section>
      <section className="panel activity-panel">
        <div className="panel-title"><div><h3>Development activity</h3><p>Your recent workspace activity</p></div><button className="text-btn">View all</button></div>
        <div className="empty-state"><div className="empty-graphic"><Activity size={24}/></div><strong>No activity yet</strong><p>When you start using ATORIAN, your recent analyses and project actions will appear here.</p></div>
      </section>
    </div>
       <section className="panel setup-panel">
      <div className="panel-title">
        <div>
          <h3>Environment setup</h3>
          <p>Prepare your workstation for QNX development.</p>
        </div>
        <StatusTag tone={qnxEnvironment?.qnxRuntime?.emulatorRunning ? 'success' : 'warning'}>
          {qnxEnvironment?.qnxRuntime?.emulatorRunning ? 'QEMU process detected' : 'QEMU process not detected'}
        </StatusTag>
      </div>

      <div className="setup-steps">
        <div className="setup-step">
          <span className="step-number">01</span>
          <div>
            <b>Create your myQNX account</b>
            <small>Access QNX Everywhere and its non-commercial licence.</small>
          </div>
          <StatusTag tone="warning">Unverified</StatusTag>
        </div>

        <div className="setup-step">
          <span className="step-number">02</span>
          <div>
            <b>Install QNX SDP 8.0</b>
            <small>Prepare the QNX development toolchain.</small>
          </div>
          <StatusTag tone={qnxEnvironment?.compiler?.detected ? 'success' : 'warning'}>
            {qnxEnvironment?.compiler?.detected ? 'Detected' : 'To do'}
          </StatusTag>
        </div>

        <div className="setup-step">
          <span className="step-number">03</span>
          <div>
            <b>Configure a QEMU target</b>
            <small>QEMU process detection only; this does not confirm that QNX has booted.</small>
          </div>
          <StatusTag tone={qnxEnvironment?.qnxRuntime?.emulatorRunning ? 'success' : 'warning'}>
            {qnxEnvironment?.qnxRuntime?.emulatorRunning
              ? `Detected - PID ${qnxEnvironment.qnxRuntime.pid}`
              : 'Not running'}
          </StatusTag>
        </div>
      </div>
        </section>
  </div>
}

function Assistant({ addToast }) {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [mode, setMode] = useState('QNX Development')
  const [aiConnected, setAiConnected] = useState(false)
const send = async () => {
  const message = input.trim();
  if (!message) return;

  setMessages(m => [
    ...m,
    { role: 'user', text: message }
  ]);

  setInput('');

  try {
    const response = await fetch(
     `${API_BASE_URL}/api/assistant/chat`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message })
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'AI request failed.');
    }

    setMessages(m => [
      ...m,
      { role: 'assistant', text: data.reply, sources: data.sources || [] }
    ]);

    // AI successfully responded
    setAiConnected(true);

    addToast(`Answer generated using ${data.provider}.`);

  } catch (error) {
    // AI request failed
    setAiConnected(false);

    setMessages(m => [
      ...m,
      {
        role: 'assistant',
        text: `Unable to generate an answer: ${error.message}`
      }
    ]);

    addToast('AI connection failed.');
  }
};

  return <div className="page-content assistant-page">
    <PageHeading eyebrow="AI WORKSPACE" title="QNX AI Assistant" desc="Your companion for understanding QNX development concepts and workflows."/>
    <div className="assistant-layout">
      <section className="panel chat-panel">
        <div className="chat-header"><div className="assistant-identity"><div className="assistant-orb"><Bot size={20}/></div><div><b>ATORIAN Assistant</b>
<span>
  <i className={`status-dot ${aiConnected ? 'green' : 'amber'}`} />
  {aiConnected ? 'AI service connected' : 'AI service not connected'}
</span>
        </div></div><button className="icon-btn" onClick={() => setMessages([])} title="Clear conversation"><RefreshCw size={16}/></button></div>
        <div className="chat-body">
          {messages.length === 0 ? <div className="chat-welcome"><div className="large-orb"><Sparkles size={27}/></div><h2>What are you working on?</h2><p>Ask a question about QNX concepts, development workflows or troubleshooting. AI responses will be available after backend integration.</p>
            <div className="prompt-grid">
              {['Explain QNX Neutrino architecture','How do I build a QNX application?','What is a QNX buildfile?','Help me understand compiler errors'].map(p => <button key={p} onClick={() => setInput(p)}>{p}<ArrowUpRight size={14}/></button>)}
            </div>
          </div> : <div className="message-list">{messages.map((m,i)=><div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role==='user'?'U':<Bot size={15}/>}</div><div className="message-content">
  <span className="message-role">{m.role==='user'?'YOU':'ATORIAN'}</span>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
          {m.role === 'assistant' && m.sources?.length > 0 && (
  <div className="message-sources">
    <strong>Retrieved QNX documentation</strong>
    {m.sources.map((source, index) => (
      <a
        key={`${source.url}-${index}`}
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        {source.title}
      </a>
    ))}
  </div>
)}
          </div></div>)}</div>}
        </div>
        <div className="chat-composer"><div className="composer-tools"><select value={mode} onChange={e=>setMode(e.target.value)}><option>QNX Development</option><option>Build Troubleshooting</option><option>Learning Mode</option></select>
       <span className="composer-note">
  {aiConnected ? 'AI Connected · Ready' : 'AI Not Connected'}
</span>
        </div><div className="composer-input"><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}} placeholder="Ask ATORIAN about QNX development..." rows="2"/><button className="send-btn" onClick={send} disabled={!input.trim()}><Send size={17}/></button></div></div>
      </section>
      <aside className="assistant-side">
        <div className="panel side-card"><div className="panel-title"><h3>Suggested topics</h3></div>{['QNX Neutrino RTOS','Processes and threads','Message passing','Buildfiles and make','QNX SDP toolchain'].map((x,i)=><button className="topic-row" key={x} onClick={()=>setInput(`Explain ${x} in QNX 8.0`)}><span>{x}</span><ChevronRight size={15}/></button>)}</div>
        <div className="panel side-card"><div className="side-card-icon"><BookOpen size={18}/></div><h3>Grounded answers</h3>
        <p>
  ATORIAN retrieves relevant official QNX documentation to support technical explanations.
</p>
        <StatusTag tone={aiConnected ? 'success' : 'warning'}>
  {aiConnected ? 'Connected' : 'Not connected'}
</StatusTag>
        </div>
        <div className="privacy-note"><ShieldCheck size={16}/><span>Developer-controlled workflow. Suggestions are not executed automatically.</span></div>
      </aside>
    </div>
  </div>
}


function Analyzer({ addToast }) {
  const [log, setLog] = useState('')
  const [fileName, setFileName] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('paste')

const [aiResult, setAiResult] = useState(null)
const [aiError, setAiError] = useState('')
const [aiLoading, setAiLoading] = useState(false)
  const run = async () => {
    if (!log.trim()) {
      addToast('Paste a build log or select a file first.')
      return
    }

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const response = await fetch(`${API_BASE_URL}/api/analyze-log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ log })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Analysis request failed.')
      }

      setResult(data)
      addToast('Build log parsed successfully.')
    } catch (err) {
      setError(err.message || 'Could not reach the Analyzer backend.')
      addToast('Build log analysis failed.')
    } finally {
      setLoading(false)
    }
  }

  const runAiDiagnosis = async () => {
    if (!log.trim()) {
      addToast('Paste a build log or select a file first.')
      return
    }

    setAiLoading(true)
    setAiError('')
    setAiResult(null)

    try {
      const response = await fetch(`${API_BASE_URL}/api/analyze-build-error`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ log })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'AI diagnosis request failed.')
      }

      if (!data.reply) {
        throw new Error('The AI backend returned no diagnosis.')
      }

     setAiResult(data)

addToast(
  data.diagnosisMode === 'deterministic_fallback'
    ? 'Deterministic fallback analysis completed.'
    : 'AI build diagnosis completed.'
)
    } catch (err) {
      setAiError(err.message || 'Could not reach the AI diagnosis backend.')
      addToast('AI diagnosis failed.')
    } finally {
      setAiLoading(false)
    }
  }

  return <div className="page-content">
    <PageHeading
      eyebrow="DIAGNOSTICS"
      title="Build Error Analyzer"
      desc="Parse actual compiler output and inspect detected diagnostics."
    />

    <div className="analyzer-grid">
      <section className="panel analyzer-input-panel">
        <div className="panel-title">
          <div>
            <h3>Build output</h3>
            <p>Paste actual compiler output or upload a log file.</p>
          </div>
          <StatusTag tone="success">Local parser</StatusTag>
        </div>

        <div className="tabs">
          <button className={tab === 'paste' ? 'selected' : ''} onClick={() => setTab('paste')}>Paste log</button>
          <button className={tab === 'upload' ? 'selected' : ''} onClick={() => setTab('upload')}>Upload file</button>
        </div>

        {tab === 'paste' ? (
          <>
            <div className="code-label">
              <span><Terminal size={14}/> BUILD OUTPUT</span>
            </div>
            <textarea
              className="log-editor"
              value={log}
             onChange={e => {
  setLog(e.target.value)
  setResult(null)
  setError('')
  setAiResult(null)
  setAiError('')
}}
              placeholder="Paste your actual QNX compiler or build output here..."
              spellCheck="false"
            />
          </>
        ) : (
          <label className="upload-zone">
            <Upload size={24}/>
            <b>{fileName || 'Choose a build log'}</b>
            <span>Supported formats: .txt, .log, .out, .err</span>
            <input
              type="file"
              accept=".txt,.log,.out,.err"
              onChange={e => {
                const file = e.target.files?.[0]
                if (!file) return
setFileName(file.name)
setResult(null)
setError('')
setAiResult(null)
setAiError('')

                const reader = new FileReader()
                reader.onload = () => setLog(String(reader.result || ''))
                reader.onerror = () => setError('Could not read the selected file.')
                reader.readAsText(file)
              }}
            />
          </label>
        )}

        <div className="input-footer">
          <span><ShieldCheck size={14}/> Log text is sent only to your local backend.</span>
          <button className="btn btn-primary" onClick={run} disabled={loading}>
            <Sparkles size={15}/>
            {loading ? 'Analysing...' : 'Analyse output'}
          </button>
          <button
  className="btn btn-primary"
  onClick={runAiDiagnosis}
  disabled={aiLoading || !log.trim()}
>
  <Sparkles size={15}/>
  {aiLoading ? 'Diagnosing...' : 'AI Diagnosis'}
</button>
        </div>
      </section>

      <section className="panel result-panel">
        <div className="panel-title">
          <div>
            <h3>Analysis results</h3>
            <p>Local diagnostics and AI-powered QNX build analysis.</p>
          </div>
          <FileSearch size={18} className="muted"/>
        </div>

        {/* AI diagnosis error */}
        {aiError && (
          <div className="empty-state">
            <AlertCircle size={20}/>
            <strong>AI diagnosis failed</strong>
            <p>{aiError}</p>
          </div>
        )}

        {/* AI diagnosis results */}
        {aiResult && (
          <div className="result-content">
            <div className="issue-heading">
              <span className="issue-icon">
                <Sparkles size={18}/>
              </span>
            <div>
  <b>
    {aiResult.diagnosisMode === 'deterministic_fallback'
      ? 'Deterministic Build Analysis'
      : 'AI Build Diagnosis'}
  </b>

  <small>
    {aiResult.diagnosisMode === 'deterministic_fallback'
      ? `Local diagnostic parser · ${aiResult.fallbackReason ? 'AI providers unavailable' : 'AI response rejected'}`
      : `${aiResult.provider} · ${aiResult.model}`}
  </small>
</div>
            </div>


<div className="result-block ai-markdown">
  <ReactMarkdown
    remarkPlugins={[remarkGfm]}
    components={{
      a: ({ children, href }) => (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      ),
      pre: ({ children }) => (
        <pre style={{
          overflowX: 'auto',
          padding: 14,
          borderRadius: 8,
          background: '#080d18'
        }}>
          {children}
        </pre>
      ),
      code: ({ children, className }) => (
        <code className={className}>
          {children}
        </code>
      ),
      table: ({ children }) => (
        <div style={{ overflowX: 'auto' }}>
          <table>{children}</table>
        </div>
      )
    }}
  >
    {aiResult.reply}
  </ReactMarkdown>
</div>


            {aiResult.sources?.length > 0 && (
              <div className="result-block">
                <label>OFFICIAL QNX DOCUMENTATION SOURCES</label>
                {aiResult.sources.map((source, index) => (
                  <p key={index}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {source.title}
                    </a>
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Local parser results */}
        {error ? (
          <div className="empty-state">
            <AlertCircle size={24}/>
            <strong>Analysis failed</strong>
            <p>{error}</p>
          </div>
        ) : !result ? (
          <div className="empty-state result-empty">
            <div className="empty-graphic orange">
              <AlertTriangle size={23}/>
            </div>
            <strong>Ready for analysis</strong>
            <p>
              Submit a real compiler log to extract its diagnostics.
              You can also run the AI diagnosis separately.
            </p>
          </div>
        ) : (
          <div className="result-content">
            <div className="demo-warning">
              <Info size={15}/>
              Parsed by {result.parser}. This section shows local parser
              results; AI diagnosis is displayed separately above.
            </div>

            <div className="issue-heading">
              <span className="issue-icon">
                <AlertCircle size={18}/>
              </span>
              <div>
                <b>Diagnostic summary</b>
                <small>
                  {result.summary.total} recognised diagnostic lines
                </small>
              </div>
            </div>

            <div style={{
              display: 'flex',
              gap: 10,
              flexWrap: 'wrap',
              margin: '16px 0'
            }}>
              <StatusTag tone="danger">
                Errors: {result.summary.errors}
              </StatusTag>
              <StatusTag tone="warning">
                Warnings: {result.summary.warnings}
              </StatusTag>
              <StatusTag tone="info">
                Notes: {result.summary.notes}
              </StatusTag>
            </div>

            {result.diagnostics.length === 0 ? (
              <div className="result-block">
                <strong>No recognised diagnostics found.</strong>
                <p>
                  The parser did not find lines matching its supported
                  compiler diagnostic format. This does not prove that
                  the build is error-free.
                </p>
              </div>
            ) : (
              result.diagnostics.map((item, index) => (
                <div className="result-block" key={index}>
                  <label>{item.severity.toUpperCase()}</label>
                  <code>{item.message}</code>
                  <p>
                    {item.file ? (
                      <>
                        File: {item.file} · Line: {item.line ?? 'N/A'}
                        {' '}· Column: {item.column ?? 'N/A'}
                      </>
                    ) : (
                      'Location unavailable (linker/build diagnostic)'
                    )}
                  </p>
                </div>
              ))
            )}

            {result.suggestions.length > 0 && (
              <div className="result-block">
                <label>GENERAL TROUBLESHOOTING SUGGESTIONS</label>
                {result.suggestions.map((item, index) => (
                  <div key={index} style={{ marginBottom: 14 }}>
                    <code>{item.diagnostic}</code>
                    <p>{item.suggestion}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="info-strip">
              <Info size={15}/>
              <span>{result.limitation}</span>
            </div>
          </div>
        )}
      </section>

      <div className="info-strip">
        <ShieldCheck size={16}/>
        <span>
          Real local compiler-log parsing and AI-powered QNX build diagnosis
          are available. AI recommendations require developer review.
          No source files are modified automatically, and this analyzer
          does not execute target binaries.
        </span>
      </div>
    </div>
  </div>
}

function Inspector({ addToast }) {
 const [selected, setSelected] = useState('')
const [folder, setFolder] = useState('')
const [files, setFiles] = useState([])
const [uploadName, setUploadName] = useState('')
const [environment, setEnvironment] = useState(null)
const [scanning, setScanning] = useState(false)
const [scanError, setScanError] = useState('')

const [projectFiles, setProjectFiles] = useState([])
const [projectResult, setProjectResult] = useState(null)
const [projectError, setProjectError] = useState('')
const [projectScanning, setProjectScanning] = useState(false)
const scanEnvironment = async () => {
  setScanning(true)
  setScanError('')
  setEnvironment(null)

  try {
    const response = await fetch(`${API_BASE_URL}/api/environment`)
    const data = await response.json()

    if (!response.ok || data.error) {
      throw new Error(data.error || 'Environment inspection failed')
    }

    setEnvironment(data)

    addToast('QNX environment inspection completed.')
  } catch (error) {
    setScanError(error.message || 'Could not reach the local backend.')
    addToast('QNX environment inspection failed.')
  } finally {
    setScanning(false)
  }
}
  const runProjectInspection = async () => {
    if (!projectFiles.length) {
      setProjectError('Select a project folder first.');
      return;
    }

    setProjectScanning(true);
    setProjectError('');
    setProjectResult(null);

    try {
      const response = await fetch(
       `${API_BASE_URL}/api/project/inspect`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            files: projectFiles
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Project inspection failed.');
      }

      setProjectResult(data);
      addToast('Project inspection completed successfully.');
    } catch (error) {
      setProjectError(
        error.message || 'Could not connect to the inspection backend.'
      );
      addToast('Project inspection failed.');
    } finally {
      setProjectScanning(false);
    }
  };


  const environmentItems = environment ? [
    { label: 'QNX SDP installation', item: environment.installation },
  { label: 'QNX compiler (qcc)', item: environment.compiler },
    { label: 'QNX target directory', item: environment.target },
    { label: 'Environment script', item: environment.environmentScript }
  ] : []

  return <div className="page-content">
    <PageHeading
      eyebrow="PROJECT WORKSPACE"
      title="Project Inspector"
      desc="Explore project files and inspect your actual QNX development environment."
      action="plus"
      actionLabel="Select project"
      onAction={() => document.getElementById('project-upload').click()}
    />

    <input
      id="project-upload"
      type="file"
      webkitdirectory="true"
      directory=""
      multiple
      hidden

onChange={async e => {
  const selectedFiles = Array.from(e.target.files || []);
  if (!selectedFiles.length) return;

  setProjectResult(null);
  setProjectError('');
  setProjectFiles([]);
  setFiles([]);
  setSelected('');

  const rootName = selectedFiles[0].webkitRelativePath.split('/')[0];

  setUploadName(rootName);
  setFolder(rootName);
  setProjectScanning(true);

  try {

const supportedExtensions = [
  '.c', '.h', '.cc', '.cpp', '.hpp',
  '.cxx', '.hxx', '.mk'
];

const ignoredDirectories = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.venv',
  'vendor',
  '.next'
]);

const supportedFiles = selectedFiles.filter(file => {
  const relativePath = file.webkitRelativePath
    .split('/')
    .slice(1);

  const name = relativePath[relativePath.length - 1].toLowerCase();

  if (relativePath.some(part => ignoredDirectories.has(part.toLowerCase()))) {
    return false;
  }

  return (
    ['makefile', 'gnumakefile', 'buildfile'].includes(name) ||
    name.endsWith('.build') ||
    supportedExtensions.some(ext => name.endsWith(ext))
  );
});


    if (supportedFiles.length > 80) {
      throw new Error('Maximum 80 supported files can be inspected at once.');
    }

    const readableFiles = supportedFiles.filter(
      file => file.size <= 256 * 1024
    );

    let totalSize = 0;

    const contents = await Promise.all(
      readableFiles.map(async file => {
        totalSize += file.size;

        if (totalSize > 2 * 1024 * 1024) {
          throw new Error('Project content exceeds the 2 MB inspection limit.');
        }

        return {
          path: file.webkitRelativePath.split('/').slice(1).join('/'),
          content: await file.text()
        };
      })
    );

    if (!contents.length) {
      throw new Error('No supported, readable project files were found.');
    }

    setProjectFiles(contents);

    setFiles(readableFiles.map(file => ({
      name: file.webkitRelativePath.split('/').slice(1).join('/'),
      type: 'file',
      detail: `${(file.size / 1024).toFixed(1)} KB`
    })));

    setSelected(contents[0].path);

    addToast(`${contents.length} project files loaded for inspection.`);
  } catch (error) {
    setProjectError(error.message || 'Could not read project files.');
    addToast('Project file loading failed.');
  } finally {
    setProjectScanning(false);
  }
}}

    />


    <section className="panel" style={{ padding: 18, marginBottom: 18 }}>
      <div className="panel-title">
        <div>
          <h3>Project source inspection</h3>
          <p>Inspect actual source files and build configuration.</p>
        </div>
        <StatusTag tone={projectResult ? 'success' : 'warning'}>
          {projectResult ? 'Inspection completed' : 'Awaiting inspection'}
        </StatusTag>
      </div>

      <p>
        {projectFiles.length} supported files loaded
        {uploadName ? ` from ${uploadName}` : ''}
      </p>

      <button
        className="btn btn-primary"
        onClick={runProjectInspection}
        disabled={!projectFiles.length || projectScanning}
      >
        <FolderSearch size={16} />
        {projectScanning ? 'Inspecting project...' : 'Inspect project'}
      </button>

      {projectError && (
        <div className="info-strip" style={{ marginTop: 14 }}>
          <AlertCircle size={16} />
          <span>{projectError}</span>
        </div>
      )}

      {projectResult && (
        <div style={{ marginTop: 22 }}>
          <h3>Inspection summary</h3>

          <div className="stats-grid">
            <StatCard label="Files inspected" value={projectResult.summary.inspectedFiles} note="Supported project files" icon={FolderOpen} />
            <StatCard label="Source files" value={projectResult.summary.sourceFiles} note="C/C++ source files" icon={Code2} />
            <StatCard label="Headers" value={projectResult.summary.headerFiles} note="Header files" icon={FileCode2} />
            <StatCard label="Entry points" value={projectResult.summary.possibleMainEntryPoints} note="Possible main() functions" icon={Activity} />
          </div>

          <h3 style={{ marginTop: 20 }}>Function Analysis</h3>

          <p>
            {projectResult.summary.detectedFunctions} functions detected
            across the inspected source and header files.
          </p>

{projectResult.groupedFunctions?.length > 0 ? (
  projectResult.groupedFunctions.map((fn, index) => (
    <div className="result-block" key={`${fn.name}-${index}`}>
      <strong>{fn.name}()</strong>

      <p>
        <strong>Return type:</strong> {fn.returnType}
      </p>

      <p>
        <strong>Parameters:</strong> {fn.parameters}
      </p>

      <div>
        <strong>Declarations ({fn.declarations.length})</strong>
        {fn.declarations.map((item, i) => (
          <p key={`declaration-${i}`}>
            <StatusTag tone="info">Declaration</StatusTag>
            {item.file} · Line {item.line}
          </p>
        ))}
      </div>

      <div>
        <strong>Definitions ({fn.definitions.length})</strong>
        {fn.definitions.map((item, i) => (
          <p key={`definition-${i}`}>
            <StatusTag tone="success">Definition</StatusTag>
            {item.file} · Line {item.line}
          </p>
        ))}
      </div>
    </div>
  ))
) : (
  <p>No functions were detected in the inspected files.</p>
)}


          <h3 style={{ marginTop: 20 }}>Detected includes</h3>
          {projectResult.includes.length ? (
            <ul>
              {projectResult.includes.map((item, index) => (
                <li key={index}><code>{item}</code></li>
              ))}
            </ul>
          ) : (
            <p>No include directives detected.</p>
          )}

          <h3 style={{ marginTop: 20 }}>Inspection findings</h3>
          {projectResult.findings.length ? (
            projectResult.findings.map((item, index) => (
              <div className="result-block" key={index}>
                <StatusTag tone={item.severity === 'warning' ? 'warning' : 'info'}>
                  {item.severity.toUpperCase()}
                </StatusTag>
                <p>{item.message}</p>
                <small>
                  {item.file || 'Project'}
                  {item.line ? ` · Line ${item.line}` : ''}
                </small>
              </div>
            ))
          ) : (
            <p>No findings were detected.</p>
          )}

          <div className="info-strip" style={{ marginTop: 16 }}>
            <Info size={16} />
            <span>{projectResult.limitations.join(' ')}</span>
          </div>
        </div>
      )}
    </section>

    <section className="panel" style={{ padding: 18, marginBottom: 18 }}>
      <div className="panel-title">
        <div>
          <h3>QNX Environment Inspector</h3>
          <p>Check the actual QNX installation files on this computer.</p>
        </div>
        <StatusTag tone={environment ? 'success' : 'warning'}>
          {environment ? 'Inspection completed' : 'Not inspected'}
        </StatusTag>
      </div>

      <button
        className="btn btn-primary"
        onClick={scanEnvironment}
        disabled={scanning}
      >
        <RefreshCw size={15} />
        {scanning ? 'Scanning environment...' : 'Scan QNX Environment'}
      </button>

      {scanError && (
        <div className="info-strip" style={{ marginTop: 14 }}>
          <AlertCircle size={16} />
          <span>{scanError}</span>
        </div>
      )}

      {environment && (
        <div style={{ marginTop: 18 }}>
          <div className="file-panel-head">
            <span>LIVE INSPECTION RESULTS</span>
            <StatusTag tone="success">API response received</StatusTag>
          </div>

          {environmentItems.map(({ label, item }) => (
            <div
              key={label}
              style={{
                padding: '12px 0',
                borderBottom: '1px solid var(--line)'
              }}
            >
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap'
              }}>
                <strong>{label}</strong>
                <StatusTag tone={item.detected ? 'success' : 'warning'}>
                  {item.detected ? 'Detected' : 'Not found'}
                </StatusTag>
              </div>

              <div style={{
                fontSize: 12,
                opacity: 0.75,
                marginTop: 6,
                overflowWrap: 'anywhere'
              }}>
                {item.path}
              </div>
            </div>
          ))}

          <div className="info-strip" style={{ marginTop: 14 }}>
            <Info size={16} />
            <span>{environment.note}</span>
          </div>
        </div>
      )}
    </section>


    <div className="project-toolbar">
      <div className="project-path">
        <Folder size={16}/>
        <b>{folder}</b>
        <ChevronRight size={14}/>
        <span>Project root</span>
      </div>
      <div className="toolbar-right">
        <StatusTag tone="warning">Local file listing</StatusTag>
        <button className="icon-btn" onClick={() => addToast('Project refresh is not implemented yet.')}>
          <RefreshCw size={16}/>
        </button>
      </div>
    </div>

    <div className="inspector-grid">
      <section className="panel file-panel">
        <div className="file-panel-head">
          <span>EXPLORER</span>
          <MoreHorizontal size={16}/>
        </div>
        <div className="file-tree">
          {files.map((f, i) => (
            <button
              key={i}
              className={`file-row ${selected === f.name ? 'selected' : ''}`}
              onClick={() => {
                setSelected(f.name)
                if (f.type === 'folder') {
                  addToast('Folder expansion is not implemented yet.')
                }
              }}
            >
              <span className="file-indent">
                {f.type === 'folder' ? <Folder size={15}/> : <FileCode2 size={15}/>}
              </span>
              <span>{f.name}</span>
            </button>
          ))}
        </div>
        <div className="file-panel-foot">
          <span>{files.length} visible entries</span>
          <span>Local listing</span>
        </div>
      </section>

      <section className="panel file-preview">
        <div className="preview-head">
          <div>
            <FileCode2 size={16}/>
            <b>{selected}</b>
            <span className="preview-language">C / project file</span>
          </div>
          <button
            className="text-btn"
            onClick={() => addToast('Source code analysis is not implemented yet.')}
          >
            Analyze file <ArrowUpRight size={14}/>
          </button>
        </div>

<div className="preview-placeholder">
  {(() => {
    const activeFile = projectFiles.find(
      file => file.path === selected
    );

    if (!activeFile) {
      return (
        <>
          <div className="empty-graphic">
            <Code2 size={24} />
          </div>
          <strong>Project preview</strong>
          <p>Select a supported source file to preview its contents.</p>
        </>
      );
    }

    return (
      <div style={{ width: '100%', textAlign: 'left' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 14
        }}>
          <strong>{activeFile.path}</strong>
          <span className="demo-warning">
            Read-only source preview
          </span>
        </div>

        <pre style={{
          maxHeight: 500,
          overflow: 'auto',
          padding: 16,
          borderRadius: 10,
          background: 'var(--surface)',
          fontSize: 12,
          lineHeight: 1.6,
          whiteSpace: 'pre',
          overflowWrap: 'normal'
        }}>
          <code>{activeFile.content}</code>
        </pre>
      </div>
    );
  })()}
</div>
</section>
</div>


    <div className="info-strip">
      <ShieldCheck size={16}/>
      <span>QNX environment results come from the local backend. Project file listing is a separate browser-side feature.</span>
    </div>
  </div>
}

function Build({ addToast }) {
  const [target, setTarget] = useState('gcc_ntox86_64')
  const [files, setFiles] = useState([])
  const [projectName, setProjectName] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [building, setBuilding] = useState(false)
  const [result, setResult] = useState(null)
  const [running, setRunning] = useState(false)
  const [runtimeResult, setRuntimeResult] = useState(null)
  const [runtimeApproval, setRuntimeApproval] = useState(false)
  const [runtimeError, setRuntimeError] = useState('')
    // ATORIAN QNX Runtime Agent status
  const [runtimeAgentStatus, setRuntimeAgentStatus] = useState(null)
  const [runtimeStatusLoading, setRuntimeStatusLoading] = useState(false)
    // ATORIAN native QNX IPC testing
  const [ipcBuilding, setIpcBuilding] = useState(false)
  const [ipcBuildResult, setIpcBuildResult] = useState(null)
  const [ipcRunning, setIpcRunning] = useState(false)
  const [ipcRunResult, setIpcRunResult] = useState(null)
  const [ipcApproval, setIpcApproval] = useState(false)
  const [ipcError, setIpcError] = useState('')
  const [ipcHistory, setIpcHistory] = useState([])
  const [ipcHistoryLoading, setIpcHistoryLoading] = useState(false)

    const checkRuntimeAgentStatus = async () => {
    setRuntimeStatusLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/qnx/runtime-status`
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error('Runtime status check failed.')
      }

      setRuntimeAgentStatus(data)
    } catch (error) {
      setRuntimeAgentStatus({
        success: false,
        reachable: false,
        error: error.message
      })
    } finally {
      setRuntimeStatusLoading(false)
    }
  }
  const loadIpcHistory = async () => {
    setIpcHistoryLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/qnx/test-history`
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Could not load test history.')
      }

      setIpcHistory(data.history || [])
    } catch (error) {
      setIpcError(error.message)
    } finally {
      setIpcHistoryLoading(false)
    }
  }

 useEffect(() => {
    loadIpcHistory()
    checkRuntimeAgentStatus()

    const statusInterval = setInterval(() => {
      checkRuntimeAgentStatus()
    }, 10000)

    return () => clearInterval(statusInterval)
  }, [])
  const buildIpcTest = async () => {
    if (ipcBuilding) return

    setIpcBuilding(true)
    setIpcError('')
    setIpcBuildResult(null)
    setIpcRunResult(null)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/build-ipc-test`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            approved: true,
            target: 'gcc_ntox86_64'
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'IPC build failed.')
      }

      setIpcBuildResult(data)
      await loadIpcHistory()

      addToast(
        data.success
          ? 'QNX IPC test runner compiled successfully.'
          : 'QNX IPC test build failed.'
      )
    } catch (error) {
      setIpcError(error.message)
      addToast('IPC build request failed.')
    } finally {
      setIpcBuilding(false)
    }
  }

  const runIpcTest = async () => {
    if (
      !ipcBuildResult?.success ||
      !ipcBuildResult?.artifactId ||
      ipcRunning
    ) return

    setIpcRunning(true)
    setIpcError('')
    setIpcRunResult(null)
    setIpcApproval(false)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/run-ipc-test`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            approved: true,
            artifactId: ipcBuildResult.artifactId
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'IPC runtime test failed.')
      }

      setIpcRunResult(data)
      await loadIpcHistory()

      addToast(
        data.success
          ? 'Native QNX IPC test passed.'
          : 'Native QNX IPC test failed.'
      )
    } catch (error) {
      setIpcError(error.message)
      addToast('IPC runtime request failed.')
    } finally {
      setIpcRunning(false)
    }
  }
  const handleFolderUpload = async (event) => {
    const selected = Array.from(event.target.files || [])
    setUploadError('')
    setReviewOpen(false)
    setResult(null)
    setFiles([])
    setProjectName('')

    if (!selected.length) return

    if (selected.length > 80) {
      setUploadError('Maximum 80 files allowed.')
      return
    }

    let totalSize = 0
    const projectFiles = []

    try {
      for (const file of selected) {
        const relativePath = file.webkitRelativePath || file.name
        const parts = relativePath.split('/')

        // Remove the selected root folder name.
        const filePath = parts.length > 1
          ? parts.slice(1).join('/')
          : file.name

        const extension = file.name.split('.').pop().toLowerCase()

        if (!['c', 'h'].includes(extension)) continue

        if (file.size > 256 * 1024) {
          throw new Error(`${file.name} exceeds the 256 KB file limit.`)
        }

        totalSize += file.size

        if (totalSize > 2 * 1024 * 1024) {
          throw new Error('Project exceeds the 2 MB upload limit.')
        }

        projectFiles.push({
          path: filePath,
          content: await file.text()
        })
      }

      if (!projectFiles.some(file => file.path.toLowerCase().endsWith('.c'))) {
        throw new Error('The selected folder must contain at least one C source file.')
      }

      if (!projectFiles.length) {
        throw new Error('No supported C source or header files were found.')
      }

      setFiles(projectFiles)
      setProjectName(selected[0].webkitRelativePath?.split('/')[0] || 'Selected project')
      addToast(`${projectFiles.length} source files loaded.`)
    } catch (error) {
      setFiles([])
      setUploadError(error.message)
    }

    event.target.value = ''
  }

  const runBuild = async () => {
    if (!files.length || building) return

    setBuilding(true)
    setResult(null)

    try {
      const response = await fetch(`${API_BASE_URL}/api/build`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          files,
          target,
          approved: true
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Build request failed.')
      }

      setResult(data)
      setReviewOpen(false)

      addToast(
        data.success
          ? 'QNX compilation and linking completed successfully.'
          : 'Build completed with compiler errors.'
      )
    } catch (error) {
      setResult({
        success: false,
        error: error.message
      })
      addToast('Build request failed.')
    } finally {
      setBuilding(false)
    }
  }
  const runOnQnx = async () => {
    if (!result?.success || !result?.artifactId || running) {
      return
    }

    setRunning(true)
    setRuntimeResult(null)
    setRuntimeError('')

    try {
      const response = await fetch(`${API_BASE_URL}/api/run-on-qnx`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          artifactId: result.artifactId,
          approved: true
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'QNX execution request failed.')
      }

      setRuntimeResult(data)

      addToast(
        data.success
          ? 'QNX application executed successfully.'
          : 'QNX application execution failed.'
      )
    } catch (error) {
      setRuntimeError(error.message || 'QNX execution failed.')
      addToast('QNX runtime request failed.')
    } finally {
      setRunning(false)
    }
  }
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="DEVELOPMENT WORKFLOW"
        title="Build & Test"
        desc="Compile C projects using the connected QNX SDP 8.0 toolchain."
      />

      <div className="build-grid">
        <section className="panel build-config">
          <div className="panel-title">
            <div>
              <h3>Build configuration</h3>
              <p>Select a project and compiler target.</p>
            </div>
            <Wrench size={18} className="muted" />
          </div>

          <label className="field-label">PROJECT SOURCE FOLDER</label>

          <label className="btn btn-secondary full" style={{ cursor: 'pointer', justifyContent: 'center' }}>
            <Upload size={16} />
            Select project folder
            <input
              type="file"
              multiple
              webkitdirectory=""
              accept=".c,.h"
              onChange={handleFolderUpload}
              style={{ display: 'none' }}
            />
          </label>

          {projectName && (
            <div className="command-preview">
              <span>SELECTED PROJECT</span>
              <code>{projectName}</code>
              <small>{files.length} source and header files loaded</small>
            </div>
          )}

          {uploadError && (
            <div className="approval-box">
              <AlertTriangle size={17} />
              <div>
                <b>Upload issue</b>
                <p>{uploadError}</p>
              </div>
            </div>
          )}

          <label className="field-label">QNX COMPILER TARGET</label>

          <select
            className="field-select"
            value={target}
            onChange={event => {
              setTarget(event.target.value)
              setReviewOpen(false)
              setResult(null)
            }}
          >
            <option value="gcc_ntox86_64">
              QNX x86_64
            </option>
            <option value="gcc_ntoaarch64le">
              QNX ARM64
            </option>
          </select>

          <div className="command-preview">
            <span>BUILD OPERATION</span>
            <code>QNX qcc -Wall -Wextra</code>
            <small>Compiler invocation managed by ATORIAN backend.</small>
          </div>

          <div className="approval-box">
            <ShieldCheck size={17} />
            <div>
              <b>Developer approval required</b>
              <p>Review the selected files and compiler target before authorizing a build.</p>
            </div>
          </div>

          {!reviewOpen ? (
            <button
              className="btn btn-primary full"
              disabled={!files.length || building}
              onClick={() => setReviewOpen(true)}
            >
              <Check size={15} />
              Review build operation
            </button>
          ) : (
            <div>
              <div className="approval-box">
                <ShieldCheck size={17} />
                <div>
                  <b>Build ready for approval</b>
                  <p>{projectName} · {files.length} files · {target}</p>
                </div>
              </div>

              <button
                className="btn btn-primary full"
                disabled={building}
                onClick={runBuild}
              >
                <Play size={15} />
                {building ? 'Building...' : 'Approve & Build'}
              </button>

              <button
                className="btn btn-secondary full"
                style={{ marginTop: 8 }}
                disabled={building}
                onClick={() => setReviewOpen(false)}
              >
                Cancel review
              </button>
            </div>
          )}
        </section>

        <section className="panel terminal-panel">
          <div className="terminal-head">
            <div>
              <span className="terminal-dot red" />
              <span className="terminal-dot yellow" />
              <span className="terminal-dot green" />
            </div>
            <span>ATORIAN TERMINAL</span>
            <span className="terminal-id">QNX SDP 8.0</span>
          </div>

          <div className="terminal-body">
            {!result && !building && (
              <div className="terminal-empty">
                <Terminal size={24} />
                <p>Build output will appear here.</p>
                <small>Upload a project to begin.</small>
              </div>
            )}

            {building && (
              <div className="terminal-message">
                <span className="term-prompt">$</span> QNX qcc
                <br /><br />
                <span className="term-muted">
                  Sending source files to the QNX compiler through WSL...
                </span>
              </div>
            )}

            {result && (
              <div className="terminal-message">
                <b style={{ color: result.success ? '#4ade80' : '#f87171' }}>
                  {result.success ? 'BUILD SUCCESS' : 'BUILD FAILED'}
                </b>

                <br /><br />

                {result.compiler && (
                  <>Compiler: {result.compiler}<br /></>
                )}

                {result.target && (
                  <>Target: {result.target}<br /></>
                )}

                {result.exitCode !== undefined && (
                  <>Exit code: {result.exitCode}<br /></>
                )}

                {result.artifact && (
                  <>Artifact: {result.artifact}<br /></>
                )}

                {result.error && (
                  <p>{result.error}</p>
                )}

                {result.output && (
                  <>
                    <br />
                    <span className="term-muted">STANDARD OUTPUT</span>
                    <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {result.output}
                    </pre>
                  </>
                )}

                {result.errors && (
                  <>
                    <br />
                    <span className="term-muted">COMPILER ERRORS</span>
                    <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {result.errors || 'No compiler errors reported.'}
                    </pre>
                  </>
                )}

                {result.note && (
                  <p className="term-muted">{result.note}</p>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>QNX Runtime Agent</h2>
            <p>Live connection status of your QNX runtime service.</p>
          </div>

          <StatusTag
            status={
              runtimeAgentStatus?.reachable
                ? 'success'
                : runtimeStatusLoading
                  ? 'warning'
                  : 'error'
            }
            label={
              runtimeStatusLoading
                ? 'Checking...'
                : runtimeAgentStatus?.reachable
                  ? 'Reachable'
                  : 'Unavailable'
            }
          />
        </div>

        <div className="runtime-status-details">
          <p>
            <strong>Host:</strong>{' '}
            {runtimeAgentStatus?.host || '127.0.0.1'}
          </p>
          <p>
            <strong>Port:</strong>{' '}
            {runtimeAgentStatus?.port || 18001}
          </p>
          <p>
            <strong>Last checked:</strong>{' '}
            {runtimeAgentStatus?.checkedAt
              ? new Date(runtimeAgentStatus.checkedAt).toLocaleTimeString()
              : 'Not checked yet'}
          </p>
        </div>

        <button
          className="secondary-button"
          onClick={checkRuntimeAgentStatus}
          disabled={runtimeStatusLoading}
        >
          <RefreshCw size={16} />
          {runtimeStatusLoading ? 'Checking...' : 'Refresh Connection'}
        </button>
      </section>

            <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Native QNX IPC Test Suite</h2>
            <p>Build and execute native QNX message-passing tests.</p>
          </div>
          <StatusTag status="success" label="QNX IPC" />
        </div>

        {ipcError && (
          <div className="error-message">
            <AlertTriangle size={16} />
            {ipcError}
          </div>
        )}

        <div className="action-row">
          <button
            className="primary-button"
            onClick={buildIpcTest}
            disabled={ipcBuilding}
          >
            <Wrench size={16} />
            {ipcBuilding ? 'Building IPC Test...' : 'Build IPC Test'}
          </button>

          <button
            className="secondary-button"
            onClick={() => setIpcApproval(true)}
            disabled={!ipcBuildResult?.success || ipcRunning}
          >
            <Play size={16} />
            Review IPC Execution
          </button>

          <button
            className="secondary-button"
            onClick={loadIpcHistory}
            disabled={ipcHistoryLoading}
          >
            <RefreshCw size={16} />
            Refresh History
          </button>
        </div>

        {ipcApproval && (
          <div className="approval-panel">
            <p>Do you approve executing the compiled IPC test on your QNX device?</p>
            <button
              className="primary-button"
              onClick={runIpcTest}
              disabled={ipcRunning}
            >
              {ipcRunning ? 'Running...' : 'Approve and Run'}
            </button>
            <button
              className="secondary-button"
              onClick={() => setIpcApproval(false)}
            >
              Cancel
            </button>
          </div>
        )}

        {ipcBuildResult && (
          <div className="result-panel">
            <h3>IPC Build Result</h3>
            <p>
              Status: {ipcBuildResult.success ? 'Successful' : 'Failed'}
            </p>
            <pre>{ipcBuildResult.output || ipcBuildResult.errors || 'No build output.'}</pre>
          </div>
        )}

        {ipcRunResult && (
          <div className="result-panel">
            <h3>IPC Runtime Result</h3>
            <p>
              Status: {ipcRunResult.success ? 'Passed' : 'Failed'}
            </p>
            <pre>{ipcRunResult.output || 'No runtime output.'}</pre>
          </div>
        )}

        <div className="history-section">
          <h3>IPC Test History</h3>

          {ipcHistoryLoading && <p>Loading test history...</p>}

          {!ipcHistoryLoading && ipcHistory.length === 0 && (
            <p>No IPC test records found.</p>
          )}

          {ipcHistory.map((item) => (
            <div className="history-item" key={item.id}>
              <div>
                <strong>
                  {item.type === 'ipc-build' ? 'IPC Build' : 'IPC Runtime Test'}
                </strong>
                <p>{new Date(item.timestamp).toLocaleString()}</p>
              </div>
              <StatusTag
                status={item.success ? 'success' : 'error'}
                label={item.success ? 'Passed' : 'Failed'}
              />
            </div>
          ))}
        </div>
      </section>
      <section className="panel test-panel">
        <div className="panel-title">
          <div>
            <h3>Test results</h3>
            <p>Compilation and live QNX target runtime verification.</p>
          </div>
          <StatusTag
            tone={
              runtimeResult?.success
                ? 'success'
                : runtimeResult || runtimeError
                  ? 'danger'
                  : result?.success
                    ? 'warning'
                    : 'warning'
            }
          >
            {runtimeResult?.success
              ? 'Execution successful'
              : runtimeResult || runtimeError
                ? 'Execution failed'
                : result?.success
                  ? 'Ready to execute'
                  : 'Awaiting successful build'}
          </StatusTag>
        </div>

        {!result?.success && (
          <div className="test-empty">
            <div className="empty-graphic">
              <ListChecks size={22} />
            </div>
            <div>
              <b>Successful build required</b>
              <p>
                Compile your QNX application successfully before
                running it on the connected QNX target.
              </p>
            </div>
          </div>
        )}

        {result?.success && (
          <div>
            <div className="approval-box">
              <ShieldCheck size={17} />
              <div>
                <b>QNX runtime execution available</b>
                <p>
                  Your compiled application is ready. Review and
                  authorize execution on the connected QNX target.
                </p>
              </div>
            </div>

            <button
              className="btn btn-primary full"
              disabled={running || !result.artifactId}
              onClick={() => setRuntimeApproval(true)}
            >
              <Play size={15} />
              {running ? 'Executing on QNX...' : 'Review runtime execution'}
            </button>

            {runtimeApproval && (
              <div className="approval-box" style={{ marginTop: 12 }}>
                <ShieldCheck size={17} />
                <div>
                  <b>Confirm execution</b>
                  <p>
                    This will run the compiled application on your
                    connected QNX target. Continue only if you trust
                    the uploaded project.
                  </p>

                  <button
                    className="btn btn-primary"
                    style={{ marginTop: 10 }}
                    disabled={running}
                    onClick={() => {
                      setRuntimeApproval(false)
                      runOnQnx()
                    }}
                  >
                    {running ? 'Running...' : 'Approve & Run on QNX'}
                  </button>

                  <button
                    className="btn btn-secondary"
                    style={{ marginTop: 8, marginLeft: 8 }}
                    disabled={running}
                    onClick={() => setRuntimeApproval(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {runtimeError && (
              <div className="approval-box" style={{ marginTop: 12 }}>
                <AlertTriangle size={17} />
                <div>
                  <b>Runtime request error</b>
                  <p>{runtimeError}</p>
                </div>
              </div>
            )}

            {runtimeResult && (
              <div className="command-preview" style={{ marginTop: 12 }}>
                <span>QNX EXECUTION RESULT</span>
                <p>
                  <b>Status:</b>{' '}
                  {runtimeResult.success ? 'Successful' : 'Failed'}
                </p>
                <p>
                  <b>Exit code:</b> {runtimeResult.exitCode ?? 'Unavailable'}
                </p>
                <p>
                  <b>Timed out:</b> {runtimeResult.timedOut ? 'Yes' : 'No'}
                </p>
                <span>PROGRAM OUTPUT</span>
                <pre style={{
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere'
                }}>
                  {runtimeResult.output || 'No output returned.'}
                </pre>
              </div>
            )}
          </div>
        )}
           </section>
    </div>
  )
}

function Docs({ addToast }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const search = query.trim();

    if (!search) {
      setResults([]);
      setError('');
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/docs/search?q=${encodeURIComponent(search)}`,
          { signal: controller.signal }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Documentation search failed.');
        }

        setResults(data.results || []);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Could not retrieve QNX documentation.');
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="KNOWLEDGE BASE"
        title="Documentation Intelligence"
        desc="Search and retrieve official QNX SDP 8.0 technical documentation."
      />

      <section className="docs-hero">
        <div className="docs-orb">
          <BookOpen size={24} />
        </div>

        <h2>Find the guidance you need.</h2>

        <p>
          Search official QNX documentation, API references,
          development guides and technical concepts.
        </p>

        <div className="docs-search">
          <Search size={18} />

          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search QNX APIs, topics and references..."
          />

          <kbd>QNX 8.0</kbd>
        </div>
      </section>

      <div className="docs-toolbar">
        <div>
          <h3>Documentation results</h3>
          <p>
            {query.trim()
              ? `${results.length} matching documents`
              : 'Search to retrieve official QNX resources.'}
          </p>
        </div>

        <StatusTag tone="success">
          Official QNX sources
        </StatusTag>
      </div>

      {loading && (
        <div className="info-strip">
          <RefreshCw size={16} />
          <span>Searching QNX documentation...</span>
        </div>
      )}

      {error && (
        <div className="info-strip">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {!query.trim() && !loading && (
        <div className="empty-state">
          <div className="empty-graphic">
            <BookOpen size={24} />
          </div>
          <strong>Search the QNX knowledge base</strong>
          <p>
            Try MsgSend, pthread_mutex_lock, process management
            or memory management.
          </p>
        </div>
      )}

      {!loading && !error && query.trim() && results.length === 0 && (
        <div className="empty-state">
          <FileSearch size={24} />
          <strong>No matching documentation found</strong>
          <p>Try another QNX API name or technical search term.</p>
        </div>
      )}

      <div className="docs-grid">
        {results.map((document, index) => (
          <article className="doc-card" key={`${document.url}-${index}`}>
            <div className="doc-icon">
              <FileText size={19} />
            </div>

            <span className="doc-category">
              QNX SDP 8.0 · Official documentation
            </span>

            <b>{document.title}</b>

            <p>
              {document.content.slice(0, 450)}
              {document.content.length > 450 ? '...' : ''}
            </p>

            {document.matchedTerms?.length > 0 && (
              <small>
                Matched: {document.matchedTerms.join(', ')}
              </small>
            )}

            <a
              className="doc-open"
              href={document.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open official QNX source <ExternalLink size={14} />
            </a>
          </article>
        ))}
      </div>

      <div className="info-strip">
        <ShieldCheck size={16} />
        <span>
          Search results are retrieved from the local ATORIAN
          documentation index. Original documents remain hosted
          by QNX.
        </span>
      </div>
    </div>
  );
}

function SettingsPage({ addToast, qnxEnvironment }) {
  const [model, setModel] = useState('Gemini (planned)')
  const [theme, setTheme] = useState('Dark')
  const [safe, setSafe] = useState(true)
  return <div className="page-content">
    <PageHeading eyebrow="PREFERENCES" title="Settings" desc="Configure your ATORIAN workspace and development preferences."/>
    <div className="settings-layout">
      <section className="panel settings-panel"><div className="panel-title"><div><h3>AI configuration</h3><p>Choose the planned AI provider for future backend integration.</p></div><Bot size={18} className="muted"/></div><label className="field-label">AI PROVIDER</label><select className="field-select" value={model} onChange={e=>setModel(e.target.value)}><option>Gemini (planned)</option><option>Other provider (future)</option></select><div className="settings-note"><Info size={15}/> No API key is stored or used in this frontend prototype.</div><button className="btn btn-secondary" onClick={()=>addToast('Provider preference is a prototype-only setting.')}>Save preference</button></section>
      <section className="panel settings-panel"><div className="panel-title"><div><h3>Developer safety</h3><p>Control how the assistant handles suggested actions.</p></div><ShieldCheck size={18} className="muted"/></div><div className="setting-row"><div><b>Require human approval</b><p>Review commands before execution.</p></div><button className={`toggle ${safe?'on':''}`} onClick={()=>setSafe(!safe)}><i/></button></div><div className="settings-note"><ShieldCheck size={15}/> Recommended for development involving embedded and real-time systems.</div></section>
      <section className="panel settings-panel"><div className="panel-title"><div><h3>Appearance</h3><p>Customize your workspace display.</p></div><SlidersHorizontal size={18} className="muted"/></div><label className="field-label">THEME</label><select className="field-select" value={theme} onChange={e=>setTheme(e.target.value)}><option>Dark</option><option>System (planned)</option><option>Light (planned)</option></select><div className="settings-note"><Info size={15}/> Dark theme is the active prototype design.</div></section>
    <section className="panel settings-panel">
  <div className="panel-title">
    <div>
     <h3>Environment</h3>
<p>QNX toolchain connection details.</p>
</div>
<Cpu size={18} className="muted"/>
</div>

<div className="env-row">
  <span>QEMU Emulator</span>
  <b>
    {qnxEnvironment?.qemu?.detected
      ? `Detected · ${qnxEnvironment.qemu.version}`
      : 'Not detected'}
  </b>
</div>
<div className="env-row">
  <span>QEMU Process</span>
  <b>
    {qnxEnvironment?.qnxRuntime?.emulatorRunning
      ? `Detected - PID ${qnxEnvironment.qnxRuntime.pid}`
      : 'Not running'}
  </b>
</div>

<div className="env-row">
  <span>QNX compiler (qcc)</span>
  <b>
    {qnxEnvironment?.compiler?.detected ? 'Detected' : 'Not detected'}
  </b>
</div>

<div className="env-row">
  <span>QNX target device</span>
  <b>Not connected</b>
</div>

<StatusTag tone={qnxEnvironment?.compiler?.detected ? 'success' : 'warning'}>
  {qnxEnvironment?.compiler?.detected ? 'Toolchain detected' : 'Setup pending'}
</StatusTag>

  <div className="settings-note">
    <Info size={15}/>
    QNX compiler detection does not mean a physical QNX device or runtime is connected.
   </div>
</section>
    </div>
  </div>
}
function Toast({ message, onClose }) {
  if (!message) return null
  return <div className="toast"><Info size={16}/><span>{message}</span><button onClick={onClose}><X size={15}/></button></div>
}

export default function App() {
  const [page, setPage] = useState('overview')
  const [backendStatus, setBackendStatus] = useState('checking')
const [qnxEnvironment, setQnxEnvironment] = useState(null)
useEffect(() => {
  const checkBackend = async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/health`
      )

      const data = await response.json()

      setBackendStatus(
        response.ok && data.status === 'online'
          ? 'online'
          : 'offline'
      )

      const environmentResponse = await fetch(
        `${API_BASE_URL}/api/environment`
      )

      const environmentData = await environmentResponse.json()

      setQnxEnvironment(
        environmentResponse.ok ? environmentData : null
      )

    } catch (error) {
      setBackendStatus('offline')
      setQnxEnvironment(null)
    }
  }

  checkBackend()

  const interval = setInterval(checkBackend, 5000)

  return () => clearInterval(interval)
}, [])
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState('')
  const addToast = (msg) => { setToast(msg); window.clearTimeout(window.__atorianToast); window.__atorianToast = window.setTimeout(()=>setToast(''), 4200) }
  const pageInfo = {
    overview: ['Overview','Workspace overview'],
    assistant: ['AI Assistant','Ask questions and explore QNX development'],
    analyzer: ['Build Analyzer','Compiler and build diagnostics'],
    inspector: ['Project Inspector','Project files and configuration'],
    build: ['Build & Test','QNX development operations'],
    docs: ['Documentation','Technical knowledge and references'],
    settings: ['Settings','Workspace preferences']
  }[page]
  const Page = {
   overview: (
  <Overview
    setPage={setPage}
    qnxEnvironment={qnxEnvironment}
  />
),
    assistant: <Assistant addToast={addToast}/>,
    analyzer: <Analyzer addToast={addToast}/>,
    inspector: <Inspector addToast={addToast}/>,
    build: <Build addToast={addToast}/>,
    docs: <Docs addToast={addToast}/>,
    settings: (
  <SettingsPage
    addToast={addToast}
    qnxEnvironment={qnxEnvironment}
  />
)
  }[page]
  return <div className="app-shell">
   <Sidebar page={page} setPage={setPage} collapsed={collapsed} setCollapsed={setCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} backendStatus={backendStatus}/>
    <main className={`main-area ${collapsed?'sidebar-collapsed':''}`}>
   <Topbar
  title={pageInfo[0]}
  subtitle={pageInfo[1]}
  setMobileOpen={setMobileOpen}
  page={page}
  qnxEnvironment={qnxEnvironment}
/>
      {Page}
      <footer className="app-footer"><span>ATORIAN QNX DEVELOPER ASSISTANT <i>·</i> FRONTEND PROTOTYPE</span><span>Built for QNX Global Hackathon 2026</span></footer>
    </main>
    <Toast message={toast} onClose={()=>setToast('')}/>
  </div>
}
