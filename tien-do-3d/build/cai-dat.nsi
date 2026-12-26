; Bộ cài cho Windows, cài theo người dùng (không cần quyền quản trị). Dùng makensis trực tiếp nên dựng được trên Linux, không cần wine.
Unicode true
!include "MUI2.nsh"
!define TEN "Tiến độ 3D"
!define KHOA "Software\Microsoft\Windows\CurrentVersion\Uninstall\TienDo3D"
Name "${TEN}"
OutFile "${OUT}"
Icon "${ICO}"
!define MUI_ICON "${ICO}"
InstallDir "$LOCALAPPDATA\Programs\TienDo3D"
RequestExecutionLevel user
SetCompressor lzma
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "${TEN}"
VIAddVersionKey "FileDescription" "${TEN}"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "LegalCopyright" " "
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\TienDo3D.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Vietnamese"

Section
  nsExec::Exec 'taskkill /IM TienDo3D.exe /F'
  Pop $0
  Sleep 500
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\GoCaiDat.exe"
  CreateShortcut "$DESKTOP\${TEN}.lnk" "$INSTDIR\TienDo3D.exe"
  CreateShortcut "$SMPROGRAMS\${TEN}.lnk" "$INSTDIR\TienDo3D.exe"
  WriteRegStr HKCU "${KHOA}" "DisplayName" "${TEN}"
  WriteRegStr HKCU "${KHOA}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${KHOA}" "DisplayIcon" "$INSTDIR\TienDo3D.exe"
  WriteRegStr HKCU "${KHOA}" "UninstallString" '"$INSTDIR\GoCaiDat.exe"'
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM TienDo3D.exe /F'
  Pop $0
  Sleep 500
  Delete "$DESKTOP\${TEN}.lnk"
  Delete "$SMPROGRAMS\${TEN}.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\TienDo3D"
  DeleteRegKey HKCU "${KHOA}"
SectionEnd
