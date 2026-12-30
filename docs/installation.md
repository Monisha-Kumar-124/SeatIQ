# SeatIQ Installation & Running Guide (Windows & Linux/macOS)

## Prerequisites

- **Python** 3.10 – 3.12 (`python --version`)
- **Node.js** 18+ & npm (`node --version`, `npm --version`)
- **Git** (`git --version`)

## 1. Clone the Repository

```bash
git clone <your-github-repo-url>
cd SeatIQ
```

## 2. Backend Setup (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install CPU-only PyTorch first (smaller, faster for machines without NVIDIA GPU)
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu

# Install backend dependencies
pip install -r requirements.txt

# Configure environment variables
copy .env.example .env

# Initialize database and seed sample demonstration data
python migrations\init_db.py

# Start Flask API server on http://localhost:5000
python run.py
```

*(On Windows Command Prompt `cmd.exe`, activate with `.venv\Scripts\activate.bat`.)*

## 3. Backend Setup (Linux / macOS)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
cp .env.example .env
python migrations/init_db.py
python run.py
```

## 4. Frontend Setup (New Terminal)

```powershell
cd frontend
copy .env.example .env   # Linux/macOS: cp .env.example .env
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

## 5. Default Development Accounts

> **Security Warning:** Change the administrator password and JWT secrets in `.env` before deploying to production.

- **Admin**: `admin@seatiq.edu` / `Admin@SeatIQ2026`
- **Student**: `ananya.sharma@seatiq.edu` / `Student@123`

## 6. Optional YOLOv8 Model Setup

When you run passenger detection in **AI MODE**, Ultralytics automatically downloads `yolov8n.pt` (~6.2 MB) into `backend/ai_engine/weights/yolov8n.pt` if internet access is available. For offline machines, download `yolov8n.pt` from Ultralytics releases and place it at that exact path.

## 7. Running Automated Tests

```bash
cd backend
pytest -v
```
