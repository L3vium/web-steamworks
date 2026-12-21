# Pushes everything in .\content to Steam with SteamPipe (steamcmd).
# Settings: build_config.json next to this script (the extension's "Build" section writes it).
# Your Steam password is NEVER stored: steamcmd asks for it (and the Steam Guard code) in this window.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

function Fail($msg) { Write-Host "ERROR: $msg" -ForegroundColor Red; exit 1 }

$cfgPath = Join-Path $here 'build_config.json'
if (-not (Test-Path $cfgPath)) { Fail "build_config.json not found next to this script." }
$c = Get-Content $cfgPath -Raw | ConvertFrom-Json

foreach ($k in 'appId', 'depotId') {
  if ("$($c.$k)" -notmatch '^\d+$') { Fail "$k in build_config.json must be a number (it is '$($c.$k)'). Set it in the extension (Project tab) or edit the file." }
}
if (-not $c.steamUser -or "$($c.steamUser)" -like 'your_*') { Fail "Set steamUser (your Steamworks build account name) in build_config.json or in the extension." }

if (-not $c.uploadBuild) {
  Write-Host "The 'Push a new build' toggle is OFF in build_config.json." -ForegroundColor Yellow
  $a = Read-Host "Push this build anyway? (y/N)"
  if ($a -notmatch '^[yY]') { Write-Host 'Cancelled, nothing was uploaded.'; exit 0 }
}

$content = Join-Path $here 'content'
$files = @(Get-ChildItem $content -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -notlike '_*' })
if ($files.Count -eq 0) { Fail "No game files in $content - copy your build there first." }

$steamcmd = "$($c.steamcmdPath)"
if (-not $steamcmd -or -not (Test-Path $steamcmd)) {
  $found = Get-Command steamcmd.exe -ErrorAction SilentlyContinue
  $local = Join-Path $here 'steamcmd\steamcmd.exe'
  if ($found) { $steamcmd = $found.Source }
  elseif (Test-Path $local) { $steamcmd = $local }
  else { Fail "steamcmd.exe not found. Install it (https://developer.valvesoftware.com/wiki/SteamCMD) and set steamcmdPath in build_config.json / the extension." }
}

$scripts = Join-Path $here 'scripts'
$output = Join-Path $here 'output'
New-Item -ItemType Directory -Force $scripts, $output | Out-Null

$desc = if ($c.description) { "$($c.description)" } else { "Build $(Get-Date -Format 'yyyy-MM-dd HH:mm')" }
$setLive = ''
if ($c.setLiveBranch -and "$($c.setLiveBranch)" -ne 'default') { $setLive = "`t`"SetLive`" `"$($c.setLiveBranch)`"" }

$app = @"
"AppBuild"
{
	"AppID" "$($c.appId)"
	"Desc" "$desc"
	"ContentRoot" "$content\"
	"BuildOutput" "$output\"
$setLive
	"Depots"
	{
		"$($c.depotId)" "depot_build_$($c.depotId).vdf"
	}
}
"@

$depot = @"
"DepotBuild"
{
	"DepotID" "$($c.depotId)"
	"FileMapping"
	{
		"LocalPath" "*"
		"DepotPath" "."
		"Recursive" "1"
	}
	"FileExclusion" "_*.txt"
	"FileExclusion" "*.pdb"
}
"@

$utf8 = New-Object System.Text.UTF8Encoding($false)
$appPath = Join-Path $scripts "app_build_$($c.appId).vdf"
[IO.File]::WriteAllText($appPath, $app, $utf8)
[IO.File]::WriteAllText((Join-Path $scripts "depot_build_$($c.depotId).vdf"), $depot, $utf8)

Write-Host "Uploading $($files.Count) files from $content to app $($c.appId) (depot $($c.depotId))..." -ForegroundColor Cyan
& $steamcmd +login $c.steamUser +run_app_build $appPath +quit
$code = $LASTEXITCODE

if ($code -eq 0) {
  Write-Host "`nUpload finished." -ForegroundColor Green
  if ($setLive) { Write-Host "Set live on branch '$($c.setLiveBranch)'." }
  else { Write-Host "Now set the build live on the default branch in Steamworks: App Admin > SteamPipe > Builds." }
} else {
  Write-Host "`nsteamcmd exited with code $code - check the log in $output" -ForegroundColor Red
}
exit $code
