# ATORIAN QNX Developer Assistant

<p align="center">
  <strong>An AI-powered host-based development assistant for QNX 8.0 developers.</strong>
  <br />
  Bring AI assistance, build-log analysis, project inspection, QNX compilation, and development-environment detection into one workspace.
</p>

<p align="center">
  <a href="https://atorian-qnx-developer-assistant.vercel.app/">Live Application</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/atorfaruk/atorian-qnx-developer-assistant">GitHub Repository</a>
</p>

---

## Overview

**ATORIAN QNX Developer Assistant** is a developer tooling project built for the **QNX Global Hackathon 2026**.

It combines an AI development assistant, build-log analysis, project inspection, QNX compilation, and development-environment detection in one interface.

The application runs on Windows and connects to QNX SDP 8.0 installed in Ubuntu 24.04 through WSL2. Its React frontend communicates with a Node.js backend, which handles AI requests, project analysis, environment detection, and approved compilation tasks.

## Project status

The project has an operational React frontend and Node.js backend, with verified integration with the QNX SDP 8.0 compiler.

The current implementation has important boundaries. In particular, documentation retrieval from official QNX sources and execution of generated applications on a physical QNX device are not yet implemented or verified. These limitations are described below rather than presented as completed functionality.

## Core capabilities

### 1. QNX AI Assistant

- AI-powered assistance for QNX development questions.
- Google Gemini as the primary AI provider.
- Groq as a fallback provider.
- Configurable model selection through backend environment variables.

### 2. Build Error Analyzer

- Accepts build or compiler logs for analysis.
- Provides diagnostic information and suggested troubleshooting steps.
- Uses the backend log-analysis endpoint.

### 3. Project Inspector

- Accepts project source files for inspection.
- Identifies functions, QNX-related headers, and API references.
- Examines build-related information, including Makefile compiler commands.
- Provides structured findings and project summaries.

**Implementation note:** Inspection uses lightweight text-based analysis and heuristics. It is not a complete C/C++ compiler or syntax parser.

### 4. Build & Test Assistant

- Builds approved C projects using the actual QNX SDP 8.0 compiler (`qcc`).
- Supports the `gcc_ntox86_64` and `gcc_ntoaarch64le` compiler targets.
- Uses Ubuntu 24.04 through WSL2.
- Requires explicit user approval before starting a build.
- Displays compiler output and build errors.

**Implementation note:** The current implementation compiles C source files. It does not automatically execute the generated application on a physical QNX device or verify its runtime behaviour.

### 5. Documentation Intelligence

- Provides a documentation-focused interface for QNX development knowledge.

**Implementation note:** Live retrieval of official QNX documentation with source references is not yet implemented.

## Technology stack

| Component | Technology |
|---|---|
| Frontend | React 18 |
| Frontend tooling | Vite 6 |
| Backend | Node.js |
| Backend API | Node.js HTTP server |
| Primary AI | Google Gemini |
| AI fallback | Groq |
| QNX compiler | QNX SDP 8.0 `qcc` |
| Build environment | Ubuntu 24.04 on WSL2 |
| Virtualization | QEMU |
| Languages | JavaScript, C |

## Architecture

The application uses a React frontend connected to a Node.js backend.

The backend handles AI requests, log analysis, project inspection, environment detection, and approved QNX compilation. QNX compilation is performed through WSL2, using the installed QNX SDP 8.0 toolchain.

```mermaid
flowchart TD
    A[Developer] --> B[React Frontend]
    B --> C[Node.js Backend]
    C --> D[AI Provider: Gemini]
    C --> E[AI Fallback: Groq]
    C --> F[Build Log Analysis]
    C --> G[Project Inspection]
    C --> H[Environment Detection]
    C --> I[WSL2: Ubuntu 24.04]
    I --> J[QNX SDP 8.0 qcc]
    C --> K[Documentation Interface]
```

## Requirements

- Windows 11
- Node.js 20 or later
- npm
- Visual Studio Code (recommended)
- Ubuntu 24.04 through WSL2
- QNX SDP 8.0 installation and applicable licence
- Gemini API key
- Groq API key for fallback AI functionality

QEMU is required for the virtual-machine workflow, but not for ordinary compilation.

## Installation and setup

### 1. Clone the repository

```powershell
git clone https://github.com/atorfaruk/atorian-qnx-developer-assistant.git
cd atorian-qnx-developer-assistant
```

### 2. Install dependencies

```powershell
npm install
```

### 3. Configure environment variables

Create a file named `.env` inside the `backend` directory.

Add the credentials and configuration required by your setup:

```env
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key

GEMINI_MODEL=gemini-3.5-flash-lite
GROQ_MODEL=openai/gpt-oss-120b

ATORIAN_BACKEND_SECRET=replace_with_a_long_random_secret
```

Replace the placeholder values with your own credentials. The backend authentication secret must match the secret configured for any server-side API proxy that forwards requests to this backend.

Never commit API keys, backend secrets, tunnel tokens, or environment files. Do not expose secrets in frontend source code or browser-visible variables.

### 4. Configure QNX SDP 8.0 in WSL2

The current build configuration expects:

- WSL distribution: `Ubuntu-24.04`
- QNX environment script: `/home/uspakie/qnx800/qnxsdp-env.sh`

The QNX environment script must be sourced before using the compiler.

Example inside Ubuntu:

```bash
source /home/uspakie/qnx800/qnxsdp-env.sh
```

Verify the compiler:

```bash
qcc -V
```

The configured compiler targets include:

```text
gcc_ntox86_64
gcc_ntoaarch64le
```

If your QNX installation is in a different location, update the corresponding configuration in `backend/qnx-build.cjs`.

### 5. Start the backend

Open a terminal at the project root and run:

```powershell
node .\backend\server.cjs
```

The backend listens at:

```text
http://127.0.0.1:3001
```

### 6. Start the frontend

Open a second terminal at the project root:

```powershell
npm run dev
```

Open the Vite address:

```text
http://localhost:5173
```

Keep both the backend and frontend terminals running while using the application.

## API endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | GET | Checks backend availability |
| `/api/environment` | GET | Detects the QNX development environment and QEMU status |
| `/api/analyze-log` | POST | Analyzes build and compiler logs |
| `/api/project/inspect` | POST | Inspects uploaded project files |
| `/api/build` | POST | Builds approved C projects using QNX `qcc` |
| `/api/assistant/chat` | POST | Sends development questions to the AI assistant |

The backend also contains additional routes used by the current application. Consult `backend/server.cjs` for the exact route implementations and request formats.

## Build security and limits

The build module includes validation and resource limits:

- Maximum 80 project files.
- Maximum 256 KB per file.
- Maximum 2 MB total project content.
- Maximum compiler output of 1 MB.
- Build timeout of 60 seconds.
- Supported compiler targets are explicitly restricted.
- Unsafe project paths are rejected.
- Explicit approval is required before compilation.

Only `.c` source files are currently selected for compilation. Supported header files can accompany the source files.

Compilation results do not establish that an application runs correctly on a QNX target.

## Testing

Run the backend test suite:

```powershell
node --test .\backend\tests\*.test.cjs
```

Create a production frontend build:

```powershell
npm run build
```

The production output is generated in:

```text
dist/
```

The project test run has reported **18 passing backend tests**, and the production frontend build has completed successfully in the development environment. Re-run these checks against the exact commit being submitted.

## Project structure

```text
atorian-qnx-developer-assistant/
│
├── api/
├── backend/
│   ├── tests/
│   ├── project-inspector.cjs
│   ├── qnx-build.cjs
│   └── server.cjs
│
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   └── styles.css
│
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── vercel.json
├── .gitignore
├── LICENSE
└── README.md
```

## Current limitations

Transparency about the current implementation is important:

- Documentation Intelligence does not yet provide live official QNX documentation retrieval.
- Project inspection uses text-based analysis rather than a full C/C++ parser.
- The build module currently compiles C source files, not C++ projects.
- Successful compilation does not guarantee successful runtime execution.
- QEMU detection identifies the emulator process and its availability; it is not an independent guest operating-system health check.
- No physical QNX target device is connected.
- Runtime execution and testing of the generated application on a physical QNX device have not been verified.

## Security

- API credentials belong in the backend `.env` file.
- Environment files must remain excluded through `.gitignore`.
- Backend authentication secrets must remain server-side.
- Build operations require explicit user approval.
- Uploaded project paths and file sizes are validated.
- The build process has execution-time and output limits.
- QNX software must be used according to the applicable licensing terms.

## Hackathon information

| Field | Details |
|---|---|
| Event | QNX Global Hackathon 2026 |
| Project | ATORIAN QNX Developer Assistant |
| Category | Developer Tooling & Host Tools |
| Repository | [GitHub](https://github.com/atorfaruk/atorian-qnx-developer-assistant) |
| Live application | [Open ATORIAN](https://atorian-qnx-developer-assistant.vercel.app/) |
| Demo video | _Add the public YouTube demonstration URL before submission._ |

**Objective:** Make QNX development more accessible by combining AI assistance, build diagnostics, project inspection, and a real QNX compilation workflow in one developer tool.

---

<p align="center">
  Built for developers working with QNX 8.0.
  <br />
  <strong>ATORIAN QNX Developer Assistant</strong>
</p>
