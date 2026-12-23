@echo off
rem Starts Pulse on this computer: the API on port 8000 and the website on port 5173.
cd /d "%~dp0"
start "Pulse API" .venv\Scripts\python.exe -m uvicorn backend.main:app --port 8000 --reload
start "Pulse website" cmd /k npm run dev --prefix frontend
timeout /t 5 >nul
start http://localhost:5173
