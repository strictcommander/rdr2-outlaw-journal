param(
    [Parameter(Mandatory=$true)][string]$Python,
    [Parameter(Mandatory=$true)][string]$ElectronDirectory,
    [Parameter(Mandatory=$true)][string]$BuildDirectory,
    [Parameter(Mandatory=$true)][string]$Output
)
$ErrorActionPreference = 'Stop'
if (Test-Path -LiteralPath $Output) { throw "目标安装包已经存在，请指定新文件名。" }
$buildPath = [IO.Path]::GetFullPath($BuildDirectory)
if (Test-Path -LiteralPath $buildPath) { throw "请使用新的构建目录。" }
New-Item -ItemType Directory -Path $buildPath | Out-Null
$modules = @('http.server', 'mimetypes', 'winreg', 'pathlib', 'inspect', 'dataclasses',
    'json', 'tempfile', 'threading', 'ctypes', 'urllib.parse', 'datetime', 'collections',
    'functools', 're', 'struct', 'traceback', 'copy', 'statistics', 'xml.etree.ElementTree',
    'msvcrt', 'Crypto.Cipher.AES', 'PySide6.QtCore')
$packages = foreach ($module in $modules) { '--hidden-import'; $module }
& $Python -m PyInstaller --log-level WARN --windowed --onedir --name RDR2Collector --optimize 1 --distpath (Join-Path $buildPath 'dist') --workpath (Join-Path $buildPath 'work') --specpath $buildPath @packages (Join-Path $PSScriptRoot 'runtime_entry.py')
if ($LASTEXITCODE) { exit $LASTEXITCODE }
& $Python -B (Join-Path $PSScriptRoot 'build_installer.py') (Join-Path $buildPath 'dist/RDR2Collector') (Join-Path $buildPath 'installer') $Output --electron $ElectronDirectory
exit $LASTEXITCODE
