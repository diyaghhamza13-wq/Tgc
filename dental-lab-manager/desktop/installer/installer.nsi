; Dental Manager — Windows installer (per-user, no administrator rights needed).
; Build: makensis -DVERSION=1.0.0 -DSRC=<path to win-unpacked> -DOUT=<setup.exe> installer/installer.nsi
Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"

!define APPNAME "Dental Manager"
!define EXE "Dental Manager.exe"
!define PUBLISHER "Hamza Diyagh"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\DentalManager"
; Earlier name of this app (up to 1.0.1), always installed in this folder by default.
!define OLDNAME "Dental Lab Manager"
!define OLDDIR "$LOCALAPPDATA\Programs\${OLDNAME}"

Name "${APPNAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${APPNAME}"
RequestExecutionLevel user
BrandingText "${APPNAME} ${VERSION}"

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "CompanyName" "${PUBLISHER}"
VIAddVersionKey "FileDescription" "${APPNAME} Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright (c) 2026 ${PUBLISHER}"

!define MUI_ICON "..\build\icon.ico"
!define MUI_UNICON "..\build\icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Arabic"

; The folder is fixed on purpose: the uninstaller removes it completely, so it must
; never be a folder that also holds the user's own files.
!macro CloseApp
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  Pop $0
  Sleep 800
!macroend

Function .onInit
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\${APPNAME}"
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd

Section "Install"
  !insertmacro CloseApp
  ; Replace the earlier "Dental Lab Manager" so that only one app remains.
  IfFileExists "${OLDDIR}\${OLDNAME}.exe" 0 noOld
    nsExec::Exec 'taskkill /F /IM "${OLDNAME}.exe"'
    Pop $0
    Sleep 800
    ExecWait '"${OLDDIR}\Uninstall.exe" /S _?=${OLDDIR}'
    RMDir /r "${OLDDIR}"
  noOld:
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk" "$INSTDIR\${EXE}"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\Uninstall ${APPNAME}.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${EXE}"

  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  StrCmp $INSTDIR "$LOCALAPPDATA\Programs\${APPNAME}" +3
    MessageBox MB_ICONSTOP "Unexpected folder: $INSTDIR" /SD IDOK
    Abort
  !insertmacro CloseApp
  Delete "$DESKTOP\${APPNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
SectionEnd
