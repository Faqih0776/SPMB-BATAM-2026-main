@echo off
REM SPMB Backend Deployment Script for Windows
REM Usage: deploy-windows.bat [staging|production]

setlocal enabledelayedexpansion

set ENV=%1
if "%ENV%"=="" set ENV=staging

set APP_DIR=C:\spmb-backend
set SERVICE_NAME=SPMBBackend

echo =========================================
echo SPMB Backend Deployment Script
echo Environment: %ENV%
echo =========================================

REM Check administrator privileges
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Error: Please run as Administrator
    pause
    exit /b 1
)

REM Create directories
echo Creating directories...
if not exist "%APP_DIR%\bin" mkdir "%APP_DIR%\bin"
if not exist "%APP_DIR%\logs" mkdir "%APP_DIR%\logs"
if not exist "%APP_DIR%\uploads" mkdir "%APP_DIR%\uploads"

REM Build application
echo Building application...
cd /d "%~dp0.."
call go mod tidy
set GOOS=windows
set GOARCH=amd64
go build -o "%APP_DIR%\bin\server.exe" .\cmd\server

if %errorLevel% neq 0 (
    echo Build failed!
    pause
    exit /b 1
)

REM Create environment file
if not exist "%APP_DIR%\.env" (
    echo Creating .env file...
    (
        echo # Server Configuration
        echo SERVER_PORT=8080
        echo SERVER_HOST=0.0.0.0
        echo GIN_MODE=release
        echo APP_ENV=%ENV%
        echo.
        echo # Database Configuration
        echo DB_HOST=localhost
        echo DB_PORT=3306
        echo DB_USER=spmb
        echo DB_PASSWORD=your_secure_password_here
        echo DB_NAME=spmb_%ENV%
        echo.
        echo # JWT Configuration
        echo JWT_SECRET=your_jwt_secret_here_change_in_production
        echo JWT_EXPIRY=24h
        echo JWT_REFRESH_EXPIRY=168h
        echo.
        echo # HMAC Configuration
        echo HMAC_SECRET=your_hmac_secret_here_change_in_production
        echo.
        echo # API Keys
        echo API_KEY=spmb-api-key-change-in-production
        echo.
        echo # Redis Configuration
        echo REDIS_ADDR=localhost:6379
        echo REDIS_PASSWORD=
        echo REDIS_DB=0
        echo.
        echo # MinIO Configuration
        echo MINIO_ENDPOINT=localhost:9000
        echo MINIO_ACCESS_KEY=minioadmin
        echo MINIO_SECRET_KEY=minioadmin
        echo MINIO_BUCKET=spmb-uploads
        echo MINIO_REGION=us-east-1
        echo MINIO_USE_SSL=false
        echo.
        echo # Email Configuration
        echo SMTP_HOST=smtp.gmail.com
        echo SMTP_PORT=587
        echo SMTP_USER=noreply@example.com
        echo SMTP_PASSWORD=your_app_password
        echo SMTP_FROM_EMAIL=noreply@example.com
        echo SMTP_FROM_NAME=SPMB Kota Batam
    ) > "%APP_DIR%\.env"
    echo Environment file created. Please update credentials!
)

REM Install NSSM (Non-Sucking Service Manager) if not exists
if not exist "C:\Program Files\nssm\nssm.exe" (
    echo NSSM not found. Please install NSSM manually:
    echo 1. Download from https://nssm.cc/download
    echo 2. Extract to C:\Program Files\nssm\
    echo 3. Run: nssm install %SERVICE_NAME% "%APP_DIR%\bin\server.exe"
    echo.
    echo Or run the server as a scheduled task or standalone application.
) else (
    echo Installing Windows service...
    "C:\Program Files\nssm\nssm.exe" install %SERVICE_NAME% "%APP_DIR%\bin\server.exe"
    "C:\Program Files\nssm\nssm.exe" set %SERVICE_NAME% AppDirectory "%APP_DIR%"
    "C:\Program Files\nssm\nssm.exe" set %SERVICE_NAME% Parameters "--env production"
    "C:\Program Files\nssm\nssm.exe" set %SERVICE_NAME% AppEnvironmentExtra "GIN_MODE=release"
    "C:\Program Files\nssm\nssm.exe" set %SERVICE_NAME% AppStdout "%APP_DIR%\logs\service.log"
    "C:\Program Files\nssm\nssm.exe" set %SERVICE_NAME% AppStderr "%APP_DIR%\logs\error.log"
    "C:\Program Files\nssm\nssm.exe" set %SERVICE_NAME% AppRotateFiles 1
    "C:\Program Files\nssm\nssm.exe" set %SERVICE_NAME% AppRotateBytes 10485760

    echo Starting service...
    "C:\Program Files\nssm\nssm.exe" start %SERVICE_NAME%
)

REM Configure Windows Firewall
echo Configuring firewall...
netsh advfirewall firewall add rule name="SPMB Backend" dir=in action=allow protocol=TCP localport=8080 >nul 2>&1

echo.
echo =========================================
echo Deployment completed successfully!
echo =========================================
echo.
echo Next steps:
echo 1. Update database credentials in %APP_DIR%\.env
echo 2. Update SMTP credentials in %APP_DIR%\.env
echo 3. Run database migrations
echo 4. Monitor logs: tail -f %APP_DIR%\logs\service.log
echo 5. Access API: http://localhost:8080
echo.
pause
