@echo off
chcp 65001 > nul
setlocal enabledelayedexpansion
TITLE Deploying Cloud Functions (Safe Mode)
cd /d "%~dp0\.."

echo ==================================================
echo   ☁️ CLOUD FUNCTIONS DEPLOYMENT (SAFE MODE)
echo ==================================================
echo [คำเตือน] เพื่อความปลอดภัยสูงสุด ป้องกัน Firebase CLI ลบฟังก์ชันเดิมบน Cloud
echo ระบบจะบังคับให้ Deploy เจาะจงรายฟังก์ชันเท่านั้น (ไม่ใช้ --force)
echo --------------------------------------------------
echo ตัวอย่างชื่อฟังก์ชันที่ใช้บ่อย:
echo   - serveSitemap,serveMerchantFeed,seoRender
echo   - recordAdTelemetry
echo   - verifySlipOcr
echo   - ga4AdSyncCron,ga4AdSyncManual
echo   - nightlyChunkGuard,rebuildAllChunksManual
echo   - syncMyPartnerBundle
echo --------------------------------------------------
set /p FN_NAME="ระบุชื่อฟังก์ชันที่ต้องการ Deploy (คั่นด้วย , หรือพิมพ์ all ถ้าต้องการเหมารวม): "

if "%FN_NAME%"=="" (
    echo.
    echo ❌ ไม่ได้ระบุชื่อฟังก์ชัน! ยกเลิกการ Deploy เพื่อความปลอดภัย
    pause
    exit /b 1
)

if /i "%FN_NAME%"=="all" (
    echo.
    echo ⚠️ คุณเลือก Deploy เหมารวมทั้งระบบ!
    set /p CONFIRM="ยืนยันหรือไม่? (พิมพ์ YES เพื่อยืนยัน): "
    if not "!CONFIRM!"=="YES" (
        echo.
        echo ยกเลิกการ Deploy เหมารวม ปลอดภัย 100%
        pause
        exit /b 0
    )
    call firebase deploy --only functions
) else (
    set "ONLY_ARG="
    for %%F in (%FN_NAME%) do (
        set "ITEM=%%F"
        if "!ONLY_ARG!"=="" (
            set "ONLY_ARG=functions:!ITEM!"
        ) else (
            set "ONLY_ARG=!ONLY_ARG!,functions:!ITEM!"
        )
    )
    echo.
    echo กำลัง Deploy: !ONLY_ARG! ...
    call firebase deploy --only !ONLY_ARG!
)

if %ERRORLEVEL% neq 0 (
    echo.
    echo ❌ [ERROR] Deployment ล้มเหลว!
    pause
    exit /b 1
)

echo.
echo ==================================================
echo ✅ Cloud Functions Deployment Complete!
echo ==================================================
pause
