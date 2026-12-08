# VMAFINTAX LMS

Enterprise Learning Management System with DRM-protected video delivery, hardware-enforced Windows desktop blackout protection, device binding, and real-time WebRTC live classrooms.

---

## Project Architecture

The repository is organized into four core components:

- **Backend API (`src/`, `prisma/`)**: Node.js, Express, and TypeScript REST API backed by PostgreSQL and Prisma ORM. Handles role-based authentication (Admin, Instructor, Student), device-binding enforcement, HLS video transcoding/streaming via FFmpeg, and LiveKit room/token orchestration.
- **Web Frontend (`frontend/`)**: React 18, TypeScript, Vite, and Tailwind CSS single-page application serving the Admin, Instructor, and Student portals.
- **Windows Desktop Client (`desktop/`)**: Electron wrapper targeting Windows (`x64`) with OS-level content protection (`SetWindowDisplayAffinity` / `setContentProtection`), DevTools/screenshot lockdown, and custom `VMAFINTAX-Desktop-Client` User-Agent identification required for student access.
- **LiveKit Media Server (`livekit/`)**: Self-hosted WebRTC media server powering low-latency live classrooms, screen sharing, and interactive sessions.

---

## Prerequisites

Ensure the following tools are installed on your development machine:

- **Node.js** `20+` and `npm`
- **PostgreSQL** `15+`
- **FFmpeg** (available on system `PATH` or via bundled `@ffmpeg-installer/ffmpeg`)
- **LiveKit Server** (`livekit/livekit-server.exe` on Windows or system-installed binary)

---

## Local Setup & Run Instructions

### 1. Configure Environment Variables

Copy the example environment file and update it with your local database, JWT, LiveKit, and SMTP credentials:

```bash
cp .env.example .env
```

### 2. Install Dependencies

Install packages for the Backend, Frontend, and Desktop client:

```bash
# Root (Backend API)
npm install

# Frontend
cd frontend
npm install

# Windows Desktop Client
cd ../desktop
npm install
cd ..
```

### 3. Database Setup & Migrations

Generate the Prisma client, apply database migrations, and optionally seed initial data:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run seed
```

### 4. Start Services in Development

Run each service in a separate terminal:

**LiveKit WebRTC Server:**
```bash
./livekit/livekit-server.exe --dev
```

**Backend API:**
```bash
npm run dev
```

**Frontend Web App:**
```bash
cd frontend
npm run dev
```

**Windows Electron Desktop Client:**
```bash
cd desktop
npm run dev
```

---

## Building for Production

### Backend API
```bash
npm run build
```

### Frontend Web App
```bash
cd frontend
npm run build
```

### Windows Desktop Installer (`.exe`)
Ensure the frontend is built first (`cd frontend && npm run build`), then package the Windows NSIS installer:

```bash
cd desktop
npm run build:win
```

The compiled installer will be generated at:
`desktop/dist-build/VMAFINTAX-Setup-1.0.0.exe`
