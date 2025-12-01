param(
    [Parameter(Position = 0)]
    [string]$Target = "help"
)

$ErrorActionPreference = 'Stop'

function Invoke-IfPresent {
    param(
        [string]$Filter,
        [string]$Script
    )

    pnpm --filter $Filter --if-present $Script
}

switch ($Target.ToLowerInvariant()) {
    'install' {
        pnpm install
        break
    }
    'lint' {
        Invoke-IfPresent '@axis/token-cli' 'lint'
        Invoke-IfPresent '@axis/token-sdk-ts' 'lint'
        Invoke-IfPresent '@axis/token-sdk-py' 'lint'
        Invoke-IfPresent '@axis/token-docs' 'lint'
        break
    }
    'test' {
        Invoke-IfPresent '@axis/token-cli' 'test'
        Invoke-IfPresent '@axis/token-sdk-ts' 'test'
        Invoke-IfPresent '@axis/token-sdk-py' 'test'
        Invoke-IfPresent '@axis/token-programs' 'test'
        break
    }
    'build' {
        Invoke-IfPresent '@axis/token-cli' 'build'
        Invoke-IfPresent '@axis/token-docs' 'build'
        break
    }
    'docs' {
        Invoke-IfPresent '@axis/token-docs' 'docs:build'
        break
    }
    'receipts' {
        Write-Host "Receipts stored in receipts/ (override with AXIS_TOKEN_RECEIPT_PATH)"
        break
    }
    default {
        Write-Host "Targets: install, lint, test, build, docs, receipts"
    }
}
