@echo off
setlocal EnableExtensions
title EyeGuard AI Launcher
cd /d "%~dp0"

echo ========================================================
echo   EyeGuard AI — Smart Digital Eye Care Assistant
echo ========================================================
echo.

set "VENV_PYTHON=%~dp0.venv\Scripts\python.exe"
set "BACKEND_DIR=%~dp0EyeGuardAI"

if not exist "%VENV_PYTHON%" (
    echo [ERROR] Python virtual environment not found at:
    echo   "%VENV_PYTHON%"
    echo.
    echo Please create the virtual environment and install dependencies first:
    echo   python -m venv --system-site-packages .venv
    echo   .venv\Scripts\python.exe -m pip install -r EyeGuardAI\requirements.txt
    echo.
    pause
    exit /b 1
)

echo [1/4] Verifying Python interpreter...
"%VENV_PYTHON%" --version
if errorlevel 1 (
    echo [ERROR] Failed to execute "%VENV_PYTHON%".
    pause
    exit /b 1
)

echo [2/4] Verifying required Python dependencies...
"%VENV_PYTHON%" -c "import flask, flask_cors, jwt, cv2, mediapipe, numpy, werkzeug, dotenv, requests; print('Core Python dependencies OK')"
if errorlevel 1 (
    echo.
    echo [ERROR] Missing or broken Python dependencies in .venv.
    echo Run the following command to repair dependencies:
    echo   .venv\Scripts\python.exe -m pip install -r EyeGuardAI\requirements.txt
    echo.
    pause
    exit /b 1
)

if not exist "%BACKEND_DIR%\models\face_landmarker.task" (
    echo [WARNING] MediaPipe model file not found at "%BACKEND_DIR%\models\face_landmarker.task".
    echo Legacy mediapipe.solutions will be used if available; otherwise CV face detection requires face_landmarker.task.
)

echo [3/4] Verifying frontend dependencies...
if not exist "%~dp0node_modules" (
    echo [ERROR] node_modules folder not found.
    echo Please install frontend dependencies once by running:
    echo   npm install
    echo.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js / npm was not found on PATH.
    echo Please install Node.js v18+ and restart your terminal.
    pause
    exit /b 1
)

echo [4/4] Starting Flask Backend and Vite Frontend...
start "EyeGuard AI Backend" /D "%BACKEND_DIR%" cmd /k "..\.venv\Scripts\python.exe app.py"

timeout /t 3 /nobreak >nul

start "EyeGuard AI Frontend" /D "%~dp0" cmd /k "npm run dev"

echo.
echo ========================================================
echo   EyeGuard AI is launching in two separate windows:
echo   - Frontend (Vite UI):   http://localhost:3000
echo   - Backend  (Flask API): http://127.0.0.1:5000
echo.
echo   Keep both command windows open while using EyeGuard AI.
echo   Close this launcher window whenever ready.
echo ========================================================
echo.
pause
