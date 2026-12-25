@echo off
title Kadr
cd /d "%~dp0"
set P=python
where py >nul 2>nul && set P=py -3
%P% kadr_pc.py
pause
