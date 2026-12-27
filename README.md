# TaskFlow

**TaskFlow** is a multi-tenant SaaS workspace and task management platform where multiple companies operate with independent workspaces, users, projects, and tasks.

> **Current Phase:** Project architecture and development environment initialization only. Authentication, tenant models, project/task CRUD, and analytics dashboards will be implemented in subsequent phases.

## Tech Stack

### Frontend (`client/`)
- React.js & Vite
- Tailwind CSS (v4 via `@tailwindcss/vite`)
- React Router
- Axios
- Lucide React
- Recharts

### Backend (`server/`)
- Node.js & Express.js (ES Modules)
- REST APIs
- MongoDB & Mongoose
- Helmet, CORS, Morgan, dotenv

### Planned for Future Phases
- Authentication & Authorization (`JWT`, `bcrypt`, RBAC)
- Multi-tenant organization/workspace isolation
- Projects, tasks, and analytics dashboards

## Design Direction
- Light theme only
- White backgrounds (`#FFFFFF`) and light grey surfaces (`#F8FAFC`)
- Indigo primary accent (`#6366F1`)
- Dark slate typography (`#0F172A`, `#475569`)
- Responsive layout with rounded components

## Folder Structure

```text
TaskFlow/
├── client/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── .gitignore
└── README.md
```

## Getting Started

### 1. Configure Environment Variables

Copy the example files and update values as needed:

```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

On Windows PowerShell:

```powershell
Copy-Item client/.env.example client/.env
Copy-Item server/.env.example server/.env
```

### 2. Install Dependencies

```bash
cd client && npm install
cd ../server && npm install
```

### 3. Run in Development

Start the backend API (default: `http://localhost:5000`):

```bash
cd server
npm run dev
```

Start the frontend client (default: `http://localhost:5173`):

```bash
cd client
npm run dev
```

> **Windows PowerShell note:** If `npm.ps1` is blocked by execution policy, run `npm.cmd` instead of `npm`.

## Available Endpoints (Initial)

- `GET /` — API status message
- `GET /api/health` — Service and database connection status
