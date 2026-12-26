# Cria o atalho "Financeiro" na area de trabalho. Rode com: npm run atalho
$raiz = Split-Path $PSScriptRoot
$destino = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Financeiro.lnk'

$atalho = (New-Object -ComObject WScript.Shell).CreateShortcut($destino)
$atalho.TargetPath = Join-Path $PSScriptRoot 'iniciar.cmd'
$atalho.WorkingDirectory = $raiz
$atalho.IconLocation = Join-Path $raiz 'web\public\icone.ico'
$atalho.WindowStyle = 7 # minimizada
$atalho.Save()

Write-Output "Atalho criado em $destino"
