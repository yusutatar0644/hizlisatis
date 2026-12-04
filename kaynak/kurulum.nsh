; Kurulum açık programı kapatmadan önce kullanıcıya sorar (Y8, G56).
!macro customCheckAppRunning
  nsExec::ExecToStack 'cmd /c tasklist /FI "IMAGENAME eq HizliPOS.exe" /NH | find /I "HizliPOS.exe"'
  Pop $0
  ${If} $0 == 0
    MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "HizliPOS açık. Açık satış varsa önce tamamlayın. Kuruluma devam etmek için program kapatılacak." IDOK +2
    Quit
    nsExec::Exec 'taskkill /IM HizliPOS.exe'
    Sleep 2000
    nsExec::Exec 'taskkill /F /IM HizliPOS.exe'
  ${EndIf}
!macroend
