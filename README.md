# Scriptwriter

<div align="center">

**A quiet, paper-inspired writing desk for stories, screenplays, and ideas.**

[![MongoDB](https://img.shields.io/badge/MongoDB-7-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=0B1F33)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

</div>

Scriptwriter is a focused screenplay workspace built around a simple idea: writing should feel calm, personal, and uncomplicated. It combines a warm paper-like editor with a compact library, folders, automatic saving, search, formatting controls, and optional typewriter sounds.

No account or sign-in is required. Scripts and folders are stored locally through MongoDB, so your work persists between sessions.

## Screenshots

### Writing library

![Scriptwriter library](docs/screenshots/library.png)

### Distraction-free editor

![Scriptwriter editor](docs/screenshots/editor.png)

### Dark mode

![Scriptwriter dark mode](docs/screenshots/dark-mode.png)

## What it does

- Create, open, edit, and delete scripts
- Organize scripts with folders and an unfiled view
- Search by title or script content
- Edit with a choice of fonts, sizes, and text alignment
- Track word count and estimated page count
- Save changes automatically after a short debounce
- Switch between daylight and night themes
- Enable or disable typewriter key and return sounds
- Use keyboard shortcuts for creating scripts and searching
- Store all workspace data in MongoDB
- Use Redis to cache script and folder reads

## How it works

```text
Browser
  ├── React + Vite interface
  ├── Debounced editor updates
  └── /api proxy
        │
        ▼
Express API
  ├── Script routes
  ├── Folder routes
  └── Health endpoint
        │
        ├── MongoDB (persistent scripts and folders)
        └── Redis (read-through caching)
```

The React client maintains the active workspace and sends selected script fields to the API with `PATCH` requests. Updates are debounced for 550 ms, which reduces database writes while the user is typing. The Express server validates requests and stores scripts and folders through Mongoose models. Redis caches collection reads and is invalidated whenever scripts or folders change.

## Tech stack

| Area | Technology |
| --- | --- |
| Front end | React 18, Vite |
| UI | Custom CSS, Lucide icons |
| Back end | Node.js, Express |
| Database | MongoDB, Mongoose |
| Cache | Redis |
| Deployment | Docker, Docker Compose |

## Project structure

```text
script_writer/
├── client/
│   ├── public/             # Static typewriter sounds
│   └── src/
│       ├── App.jsx         # Workspace, library, editor, and UI state
│       ├── lib/api.js      # Browser API client
│       ├── styles.css      # Light and dark visual system
│       └── main.jsx        # React entry point
├── server/
│   └── src/
│       ├── index.js        # Express app and MongoDB startup
│       ├── cache.js        # Redis connection and helpers
│       ├── models/         # Mongoose models
│       └── routes/         # Script and folder endpoints
├── docker-compose.yml
├── Dockerfile
└── README.md
```

## Run locally

### Prerequisites

- Node.js 18 or newer
- npm
- MongoDB
- Optional: Redis

### 1. Install dependencies

```powershell
npm install
```

### 2. Configure the server

Copy the example environment file:

```powershell
Copy-Item server/.env.example server/.env
```

The default configuration is suitable for a local MongoDB instance:

```env
MONGO_URI=mongodb://127.0.0.1:27017/scriptwriter
REDIS_URL=redis://127.0.0.1:6379
PORT=5000
```

MongoDB and Redis are optional from a startup perspective: Redis becomes unavailable when its service is not running, and the app continues without caching.

### 3. Start development mode

```powershell
npm run dev
```

This starts the Express API and Vite development server together. Open the Vite URL printed by the terminal.

### 4. Build for production

```powershell
npm run build
npm start
```

The server serves the built React app from `client/dist` and exposes the application at `http://localhost:5000`.

## Run with Docker

Docker Compose starts MongoDB, Redis, and the application as one stack.

```powershell
docker compose up --build
```

Open [http://localhost:5000](http://localhost:5000).

MongoDB and Redis use named Docker volumes, so their data remains available after containers are stopped:

```text
mongo-data
redis-data
```

To stop the stack:

```powershell
docker compose down
```

## Deploy to Render

The repository includes a `render.yaml` Blueprint, so Render can build and start the Docker app.

1. Create a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.
2. Create a database user and allow network access from `0.0.0.0/0` for Render.
3. Copy the Atlas connection string and replace `<password>` with the database user's password.
4. In Render, select **New > Blueprint** and connect this GitHub repository.
5. Render will create the `scriptwriter` Web Service and request the `MONGO_URI` value.
6. Paste the Atlas connection string into `MONGO_URI`.

Render's free web tier uses the following settings:

```text
Runtime: Docker
Health check: /api/health
Port: 5000
Region: closest to the MongoDB cluster
```

Redis is optional. The application automatically reports Redis as unavailable and continues to work without `REDIS_URL`.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Check API and Redis status |
| `GET` | `/api/scripts` | List scripts |
| `POST` | `/api/scripts` | Create a script |
| `PATCH` | `/api/scripts/:id` | Update script fields |
| `DELETE` | `/api/scripts/:id` | Delete a script |
| `GET` | `/api/folders` | List folders |
| `POST` | `/api/folders` | Create a folder |
| `DELETE` | `/api/folders/:id` | Delete a folder |

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + N` | Create a new script |
| `Ctrl/Cmd + K` | Focus script search |

## License

This project is provided for personal and educational use.
