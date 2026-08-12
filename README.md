# Intelicore ERP 🚀

Intelicore ERP is a comprehensive, enterprise resource planning (ERP) platform designed with modular architecture, robust automation hooks, and AI-enhanced operational insights. The application is built using a modern decoupled architecture: a **Next.js** SPA frontend and a **Python FastAPI** REST backend.

---

## 🏗️ Architecture & Modules

The platform is designed to handle multiple independent workflows for businesses:
- **HR & Recruitment**: Complete employee lifecycle management, attendance tracking, leave requests, and recruiting pipelines.
- **Finance**: Expense logging, receivables tracking, payroll structures, and vendor payment integrations.
- **Inventory & Supply Chain**: Supplier contacts, real-time stock updates, order dispatch status, and alerts.
- **Manufacturing**: Live production lines management, order queues, and resource capacity planning.
- **AI Insights**: Integrated forecasting for sales trends, inventory levels, and anomaly detection in expenses.
- **Communication Hub**: Built-in real-time Chat and Announcement system via WebSockets.

---

## 🛠️ Technology Stack

### Frontend
- **Framework**: Next.js 15 (React, TypeScript)
- **Styling**: Vanilla CSS & Tailwind CSS
- **State & Utilities**: Axios (REST client), Framer Motion (premium animations), Lucide React (icons)

### Backend
- **Framework**: FastAPI (Asynchronous Python)
- **Database ORM**: SQLAlchemy with PostgreSQL / SQLite support
- **Migrations**: Alembic
- **Real-time Engine**: WebSockets

---

## ⚡ Quick Deployment Guide

To deploy this project to the web for free, follow this configuration:

1. **Database**: Host a PostgreSQL instance on [Neon.tech](https://neon.tech/) or [Supabase](https://supabase.com/).
2. **Backend**: Host the `backend` folder on [Render.com](https://render.com/) as a **Web Service**.
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - Environment Variables:
     - `DATABASE_URL`: Set to your production PostgreSQL connection string.
3. **Frontend**: Host the `frontend` folder on [Vercel](https://vercel.com/) linked to your GitHub.
   - Environment Variables:
     - `NEXT_PUBLIC_API_BASE_URL`: Set to your Render backend URL (e.g. `https://your-backend.onrender.com`).

---

## 💻 Local Development Setup

### 1. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS/Linux:
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the database reset/seed scripts:
   ```bash
   python reset_db.py
   python seed_demo.py
   ```
5. Launch the FastAPI server:
   ```bash
   uvicorn main:app --reload
   ```

### 2. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables in `.env.local`:
   ```env
   NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```

---

## 🔑 Demo Access Credentials

To experience the system without going through the registration flow, use the pre-seeded demo company details:
- **Admin Gateway**:
  - **Email**: `admin@demo.com`
  - **Password**: `admin123`
- **Staff Gateway**:
  - **Email**: `employee@demo.com`
  - **Password**: `employee123`
