@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
set "REPO=Prototype19/salt-and-blade"
set "DEST=https://github.com/%REPO%.git"
echo Salt and Blade - publish local main to %REPO%
where.exe git.exe >nul 2>nul
if errorlevel 1 goto nogit
git rev-parse --verify main >nul 2>nul
if errorlevel 1 goto nocommit
set "CORRECT_ORIGIN="
for /f "delims=" %%G in ('git remote get-url --push origin') do if "%%G"=="%DEST%" set "CORRECT_ORIGIN=1"
if not defined CORRECT_ORIGIN goto remote
if /I "%~1"=="--check" (
  echo Local branch and destination checked. No network operation requested.
  exit /b 0
)
echo.
echo This will push committed changes to %DEST%
echo Sign in as Prototype19 if Git asks. Never paste credentials into chat.
git ls-remote "%DEST%" >nul 2>nul
if not errorlevel 1 goto push
where.exe gh.exe >nul 2>nul
if errorlevel 1 goto manual
gh auth status >nul 2>nul
if errorlevel 1 goto manual
gh repo create "%REPO%" --private --description "An original single-player pirate adventure in the Cinder Isles"
if not errorlevel 1 goto push
:manual
echo.
echo Complete the following in the GitHub browser tab.
echo 1. Choose Prototype19 as owner and salt-and-blade as name.
echo 2. Select Private. Leave README, .gitignore, and license off.
echo 3. Click Create repository. If it already exists, check your sign-in.
start "" "https://github.com/new?name=salt-and-blade"
echo.
echo When the empty repository is ready, return to this window.
pause
:push
git push "%DEST%" main:refs/heads/main
if errorlevel 1 goto failed
git fetch "%DEST%" refs/heads/main:refs/remotes/origin/main
if errorlevel 1 goto failed
git branch --set-upstream-to=origin/main main
if errorlevel 1 goto failed
for /f %%A in ('git rev-parse main') do set "LOCALHEAD=%%A"
for /f %%A in ('git rev-parse origin/main') do set "REMOTEHEAD=%%A"
if not defined LOCALHEAD goto failed
if not "%LOCALHEAD%"=="%REMOTEHEAD%" goto failed
echo.
echo Published and verified https://github.com/%REPO%
pause
exit /b 0
:nogit
echo Git is missing. Install Git for Windows, then try again.
goto stop
:nocommit
echo No local main commit found. Use this in the original project folder.
goto stop
:remote
echo The origin URL does not match %DEST%. No changes made.
goto stop
:failed
echo Publication or verification failed. Check your sign-in and network.
echo No force push was attempted. Review the Git message above before retrying.
:stop
if /I not "%~1"=="--check" pause
exit /b 1
