param([Parameter(Mandatory=$true)][string]$Python, [Parameter(Mandatory=$true)][string]$ElectronBinary)
$ErrorActionPreference = 'Stop'
$source = Split-Path $PSScriptRoot
$testRoot = Join-Path ([IO.Path]::GetTempPath()) ('rdr2-brand-check-' + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($testRoot)
$assembly = Join-Path $testRoot 'installer-check.dll'
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /target:library "/out:$assembly" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.CSharp.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll (Join-Path $source 'installer.cs')
if ($LASTEXITCODE) { throw '编译安装器检查失败' }
$installer = [Reflection.Assembly]::LoadFrom($assembly).GetType('Installer')
$install = $installer.GetMethod('InstallShortcuts', [Reflection.BindingFlags]'Static, NonPublic')
$shellObj = New-Object -ComObject WScript.Shell
$old = '荒野大镖客2收集助手.lnk'
$new = 'RDR2 亡命手记.lnk'
$count = 0
function Check($ok, $label) {
    if (-not $ok) { throw $label }
    $script:count++
}
function New-Folder($name) { [IO.Directory]::CreateDirectory((Join-Path $testRoot $name)).FullName }
function New-Link($folder, $name, $target, $argsText='') {
    $link = $shellObj.CreateShortcut((Join-Path $folder $name))
    $link.TargetPath = $target
    $link.Arguments = $argsText
    $link.WorkingDirectory = Split-Path $target
    $link.IconLocation = $target + ',0'
    $link.Save()
}
function Run-Install([string[]]$folders) {
    $params = [object[]]::new(3)
    $params[0] = $root.ToString()
    $params[1] = $currentExe.ToString()
    $params[2] = $folders
    $install.Invoke($null, $params)
}
# 测试专用的版本目录、安装记录和快捷方式。所有操作均在新建的临时目录内进行。
$root = New-Folder 'program'
$priorDir = New-Folder 'program/v1.0.1000.1'
$currentDir = New-Folder 'program/v1.0.1000.2'
foreach ($directory in @($priorDir,$currentDir)) {
    [IO.File]::WriteAllText((Join-Path $directory 'installed-files.txt'), "RDR2Collector.exe")
    [IO.File]::WriteAllText((Join-Path $directory 'RDR2Collector.exe'), "test fixture")
}
$priorExe = Join-Path $priorDir 'RDR2Collector.exe'
$currentExe = Join-Path $currentDir 'RDR2Collector.exe'
$desk = New-Folder 'desktop'
$menu = New-Folder 'start'
foreach ($dir in @($desk,$menu)) { New-Link $dir $old $priorExe }
Check ((Run-Install @($desk,$menu)) -eq '') '升级应成功'
foreach ($dir in @($desk,$menu)) {
    $lnk = $shellObj.CreateShortcut((Join-Path $dir $new))
    Check (-not (Test-Path -LiteralPath (Join-Path $dir $old))) '旧快捷方式应改名'
    Check ($lnk.TargetPath -eq $currentExe -and $lnk.IconLocation -eq "$currentExe,0" -and $lnk.Description -eq 'RDR2 亡命手记') '快捷方式的名称、图标或目标有误'
}
Check ((Run-Install @($desk,$menu)) -eq '') '重复安装应保持正确目标'
$fresh = New-Folder 'fresh'
Check ((Run-Install @($fresh)) -eq '' -and (Test-Path -LiteralPath (Join-Path $fresh $new))) '首次安装应创建新名称'
$custom = New-Folder 'custom'
New-Link $custom $old $priorExe '--state-dir custom'
Check ((Run-Install @($custom)) -like '*已保留*' -and (Test-Path -LiteralPath (Join-Path $custom $old))) '旧名称的自定义快捷方式必须保留并报告'
New-Link $fresh $old $priorExe
Check ((Run-Install @($fresh)) -like '*旧快捷方式也已保留*' -and (Test-Path -LiteralPath (Join-Path $fresh $old))) '两个名称同时存在时必须报告'
$first = New-Folder 'first'
$occupied = New-Folder 'occupied'
$foreign = Join-Path $testRoot 'elsewhere.exe'
[IO.File]::WriteAllText($foreign, 'foreign test fixture')
New-Link $first $old $priorExe
New-Link $occupied $new $foreign
$failed = $false
try { [void](Run-Install @($first,$occupied)) } catch { $failed = $true }
Check ($failed -and (Test-Path -LiteralPath (Join-Path $first $old)) -and -not (Test-Path -LiteralPath (Join-Path $first $new)) -and $shellObj.CreateShortcut((Join-Path $occupied $new)).TargetPath -eq $foreign) '新名称被占用时不得修改任何快捷方式'
$version = [Diagnostics.FileVersionInfo]::GetVersionInfo($assembly)
Check ($version.ProductName -eq 'RDR2 亡命手记' -and $version.FileDescription -eq 'RDR2 亡命手记 安装程序') '安装器的 Windows 产品名有误'
$branded = Join-Path $testRoot 'RDR2Collector.exe'
& $Python -B -c 'import sys; from pathlib import Path; sys.path.insert(0,sys.argv[1]); from build_browser_runtime import brand_browser_exe; brand_browser_exe(Path(sys.argv[2]),Path(sys.argv[3]),Path(sys.argv[1])/"electron/collector.ico")' $source $ElectronBinary $branded
if ($LASTEXITCODE) { throw '生成 Windows 显示名测试样本失败' }
$version = [Diagnostics.FileVersionInfo]::GetVersionInfo($branded)
Check ($version.ProductName -eq 'RDR2 亡命手记' -and $version.FileDescription -eq 'RDR2 亡命手记' -and $version.Comments -eq 'RDR2 Outlaw Journal' -and $version.OriginalFilename -eq 'RDR2Collector.exe') '可执行文件的 Windows 产品名有误'
Write-Output "通过 $count，失败 0"
