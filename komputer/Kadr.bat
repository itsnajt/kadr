@echo off
title Kadr
cd /d "%~dp0"
set KADR_LOOP=1
set P=python
where py >nul 2>nul && set P=py -3
:start
%P% kadr_pc.py
if %errorlevel%==75 goto start
if %errorlevel%==0 exit /b
echo.
echo Jesli brakuje Pythona, zainstaluj go z python.org i zaznacz "Add to PATH".
pause
