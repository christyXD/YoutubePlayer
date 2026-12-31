@echo off
rem Releve les vraies basses des sons de la playlist, pour les effets du site.
cd /d "%~dp0"
node tools/learn.mjs
