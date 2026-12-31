@echo off
chcp 65001 >nul
title XAUUSD Live Dashboard
cd /d "%~dp0"
echo ================================================
echo   XAUUSD Live Dashboard - localhost
echo ================================================
echo.
set "PYCMD="
py -3 --version >nul 2>&1
if not errorlevel 1 set "PYCMD=py -3"
if not defined PYCMD (
  python --version >nul 2>&1
  if not errorlevel 1 set "PYCMD=python"
)
if not defined PYCMD (
  echo [GALTI] Is computer par Python nahi mila.
  echo Dashboard chalane ke liye Python 3 chahiye - bilkul free hai.
  echo.
  echo 1. Browser mein ye kholo:  https://www.python.org/downloads/
  echo 2. Python 3 download karke install karo.
  echo    Install karte time "Add python.exe to PATH" wala tick zaroor lagana.
  echo 3. Phir is start.bat ko dobara double-click karo.
  echo.
  start https://www.python.org/downloads/
  pause
  exit /b 1
)
echo Python mil gaya: %PYCMD%
echo Dashboard start ho raha hai...
echo Browser mein khulega: http://localhost:8765
echo.
echo Band karne ke liye is window mein Ctrl+C dabao
echo ya is window ko band kar do.
echo.
start "" http://localhost:8765
%PYCMD% server.py
echo.
echo Dashboard band ho gaya.
pause
