param(
    [string]$Target = "help"
)

function Invoke-CommandSafe {
    param(
        [string]$Command
    )
    Write-Host "→ $Command" -ForegroundColor Cyan
    pwsh -NoLogo -NoProfile -Command $Command
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed: $Command"
    }
}

switch ($Target.ToLowerInvariant()) {
    'setup' {
        Invoke-CommandSafe 'pnpm -w install'
        Invoke-CommandSafe 'cargo fetch'
        Invoke-CommandSafe 'python -m pip install --upgrade pip'
        Invoke-CommandSafe 'pip install -r requirements.txt'
        Invoke-CommandSafe 'flutter --version'
    }
    'fmt' {
        & $PSCommandPath fmt-rust
        & $PSCommandPath fmt-node
        & $PSCommandPath fmt-python
        & $PSCommandPath fmt-flutter
    }
    'fmt-rust' { Invoke-CommandSafe 'cargo fmt' }
    'fmt-node' { Invoke-CommandSafe 'pnpm -w exec prettier --write "**/*.{ts,tsx,js,jsx,json,md}"' }
    'fmt-python' { Invoke-CommandSafe 'ruff format .' }
    'fmt-flutter' { Invoke-CommandSafe 'dart format --set-exit-if-changed axis/apps/mobile/axis-snipepro-flutter' }
    'lint' {
        & $PSCommandPath lint-rust
        & $PSCommandPath lint-node
        & $PSCommandPath lint-python
        & $PSCommandPath lint-flutter
    }
    'lint-rust' { Invoke-CommandSafe 'cargo clippy --all-targets --all-features -- -D warnings' }
    'lint-node' { Invoke-CommandSafe 'pnpm -w lint' }
    'lint-python' {
        Invoke-CommandSafe 'ruff check .'
        Invoke-CommandSafe 'mypy axis-coin\packages\token-sdk-py'
    }
    'lint-flutter' { Invoke-CommandSafe 'dart analyze axis/apps/mobile/axis-snipepro-flutter' }
    'docs' { Invoke-CommandSafe 'Set-Location axis-coin; pnpm --filter /token-docs --if-present docs:build' }
    'build' {
        Invoke-CommandSafe 'cargo build --workspace'
        Invoke-CommandSafe 'pnpm -r --if-present build'
        Invoke-CommandSafe 'flutter build apk --debug --dart-define=AXIS_ENV=dev --target=lib/main.dart --project-dir axis/apps/mobile/axis-snipepro-flutter'
    }
    'release' {
        Invoke-CommandSafe 'cargo build --release --workspace'
        Invoke-CommandSafe 'pnpm --filter @axis/engine run build'
        Invoke-CommandSafe 'pnpm --filter @axis/desktop run tauri:build'
        Invoke-CommandSafe 'flutter build apk --release --project-dir axis/apps/mobile/axis-snipepro-flutter'
    }
    'test' {
        & $PSCommandPath test-rust
        & $PSCommandPath test-node
        & $PSCommandPath test-python
        & $PSCommandPath test-flutter
    }
    'test-rust' { Invoke-CommandSafe 'cargo test --workspace' }
    'test-node' { Invoke-CommandSafe 'pnpm -w test' }
    'test-python' { Invoke-CommandSafe 'pytest -q' }
    'test-flutter' { Invoke-CommandSafe 'flutter test axis/apps/mobile/axis-snipepro-flutter' }
    'windows-installer' {
        $script = Join-Path (Split-Path $PSCommandPath -Parent) 'scripts/build-windows-installer.ps1'
        if (-not (Test-Path $script)) {
            throw "Missing script: $script"
        }
        Write-Host '[build] Running build-windows-installer.ps1' -ForegroundColor Cyan
        pwsh -NoLogo -NoProfile -File $script
        if ($LASTEXITCODE -ne 0) {
            throw 'Windows installer build failed'
        }
    }
    Default {
        Write-Host 'Targets: setup, fmt, lint, build, release, test, docs, windows-installer' -ForegroundColor Yellow
    }
}

