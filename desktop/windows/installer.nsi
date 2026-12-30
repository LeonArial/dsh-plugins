; 蓝宝 Windows 客户端安装脚本（首版标准 NSIS 安装器）。
;
; 用法（makensis 在构建目录执行）：
;   makensis /INPUTCHARSET UTF8 \
;     /DPAYLOAD_DIR=C:\lanbao-build\payload \
;     /DOUTFILE=C:\lanbao-build\dist\Lanbao-0.4.0-rc.1-win-x64.exe \
;     /DPRODUCT_VERSION=0.4.0-rc.1 \
;     installer.nsi
;
; PAYLOAD_DIR 目录内容就是安装到 $INSTDIR 的应用文件（含 Lanbao.exe 和 resources）。
Unicode True

!ifndef PAYLOAD_DIR
  !error "缺少 PAYLOAD_DIR"
!endif
!ifndef OUTFILE
  !define OUTFILE "Lanbao-0.4.0-rc.1-win-x64.exe"
!endif
!ifndef PRODUCT_VERSION
  !define PRODUCT_VERSION "0.4.0-rc.1"
!endif
!ifndef PRODUCT_FILE_VERSION
  !define PRODUCT_FILE_VERSION "0.4.0.0"
!endif

!define PRODUCT_NAME "蓝宝"
!define PRODUCT_EXE "Lanbao.exe"
!define UNINSTALLER_NAME "Uninstall Lanbao.exe"
!define APP_REG_KEY "Software\Lanbao"
!define UNINSTALL_REG_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lanbao"

Name "${PRODUCT_NAME}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\Lanbao"
InstallDirRegKey HKCU "${APP_REG_KEY}" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"

!ifdef INSTALLER_ICON
  !define MUI_ICON "${INSTALLER_ICON}"
  !define MUI_UNICON "${INSTALLER_ICON}"
!endif
!ifdef WELCOME_BITMAP
  !define MUI_WELCOMEFINISHPAGE_BITMAP "${WELCOME_BITMAP}"
  !define MUI_UNWELCOMEFINISHPAGE_BITMAP "${WELCOME_BITMAP}"
!endif
!ifdef HEADER_BITMAP
  !define MUI_HEADERIMAGE
  !define MUI_HEADERIMAGE_BITMAP "${HEADER_BITMAP}"
  !define MUI_HEADERIMAGE_UNBITMAP "${HEADER_BITMAP}"
!endif

!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${PRODUCT_EXE}"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "SimpChinese"

BrandingText "${PRODUCT_NAME}"
VIProductVersion "${PRODUCT_FILE_VERSION}"
VIAddVersionKey "ProductName" "${PRODUCT_NAME}"
VIAddVersionKey "CompanyName" "中国建筑第八工程局有限公司"
VIAddVersionKey "FileDescription" "蓝宝安装程序"
VIAddVersionKey "FileVersion" "${PRODUCT_VERSION}"
VIAddVersionKey "ProductVersion" "${PRODUCT_VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 中国建筑第八工程局有限公司"
VIAddVersionKey "OriginalFilename" "Lanbao-${PRODUCT_VERSION}-win-x64.exe"

Section "Install"
  ; 覆盖安装前尝试结束正在运行的客户端；静默升级通常已由 electron-updater 退出进程。
  nsExec::ExecToLog 'taskkill /IM "${PRODUCT_EXE}" /F'
  Pop $0

  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD_DIR}\*"
  WriteUninstaller "$INSTDIR\${UNINSTALLER_NAME}"

  CreateShortCut "$DESKTOP\${PRODUCT_NAME}.lnk" "$INSTDIR\${PRODUCT_EXE}" "" "$INSTDIR\${PRODUCT_EXE}" 0
  CreateDirectory "$SMPROGRAMS\${PRODUCT_NAME}"
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\${PRODUCT_NAME}.lnk" "$INSTDIR\${PRODUCT_EXE}" "" "$INSTDIR\${PRODUCT_EXE}" 0
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\卸载 ${PRODUCT_NAME}.lnk" "$INSTDIR\${UNINSTALLER_NAME}"

  WriteRegStr HKCU "${APP_REG_KEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_REG_KEY}" "DisplayName" "${PRODUCT_NAME}"
  WriteRegStr HKCU "${UNINSTALL_REG_KEY}" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr HKCU "${UNINSTALL_REG_KEY}" "Publisher" "中国建筑第八工程局有限公司"
  WriteRegStr HKCU "${UNINSTALL_REG_KEY}" "DisplayIcon" "$INSTDIR\${PRODUCT_EXE},0"
  WriteRegStr HKCU "${UNINSTALL_REG_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_REG_KEY}" "UninstallString" '"$INSTDIR\${UNINSTALLER_NAME}"'
  WriteRegStr HKCU "${UNINSTALL_REG_KEY}" "QuietUninstallString" '"$INSTDIR\${UNINSTALLER_NAME}" /S'
  WriteRegDWORD HKCU "${UNINSTALL_REG_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_REG_KEY}" "NoRepair" 1

  ; 登录完成后由浏览器拉起 dsh://open
  WriteRegStr HKCU "Software\Classes\dsh" "" "URL:蓝宝"
  WriteRegStr HKCU "Software\Classes\dsh" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\dsh\shell\open\command" "" '"$INSTDIR\${PRODUCT_EXE}" "%1"'

  ; 记录本次安装来源，便于静默升级时定位安装目录。
  WriteRegStr HKCU "${APP_REG_KEY}" "Version" "${PRODUCT_VERSION}"
SectionEnd

Function .onInstSuccess
  ; electron-updater 静默升级时传入 --updated /S /D=...，安装完成后重新拉起客户端。
  IfSilent 0 done
  ${GetParameters} $R0
  ${GetOptions} $R0 "--updated" $R1
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\${PRODUCT_EXE}" --updated'
  ${EndIf}
done:
FunctionEnd

Section "Uninstall"
  nsExec::ExecToLog 'taskkill /IM "${PRODUCT_EXE}" /F'
  Pop $0

  Delete "$DESKTOP\${PRODUCT_NAME}.lnk"
  Delete "$SMPROGRAMS\${PRODUCT_NAME}\${PRODUCT_NAME}.lnk"
  Delete "$SMPROGRAMS\${PRODUCT_NAME}\卸载 ${PRODUCT_NAME}.lnk"
  RMDir "$SMPROGRAMS\${PRODUCT_NAME}"

  ReadRegStr $0 HKCU "Software\Classes\dsh\shell\open\command" ""
  StrCpy $1 '"$INSTDIR\${PRODUCT_EXE}" "%1"'
  ${If} $0 == $1
    DeleteRegKey HKCU "Software\Classes\dsh"
  ${EndIf}

  DeleteRegKey HKCU "${UNINSTALL_REG_KEY}"
  DeleteRegKey HKCU "${APP_REG_KEY}"

  ; 只删除安装目录；%APPDATA% 和 ~/.dsh 下的用户数据保留。
  RMDir /r "$INSTDIR"
SectionEnd
