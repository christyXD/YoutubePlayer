@echo off
chcp 65001 >nul
rem Telecharge les sons qui manquent, releve leurs basses, puis met le site a jour.
cd /d "%~dp0"
node tools/learn.mjs --auto
pause
