<#
.SYNOPSIS
    Interactive guided deployment script for Show Me on Google Cloud Run.

.DESCRIPTION
    Walks through prerequisites, Google Cloud authentication, project/region selection,
    API enablement, Cloud Firestore (Native Mode) provisioning, Secret Manager setup
    for GEMINI_API_KEY, runtime service account IAM configuration (supporting both
    dedicated least-privilege SA and sprint/lab default Compute SA fallback),
    Cloud Run source deployment, and live post-deployment verification.

.EXAMPLE
    .\scripts\deploy-cloud-run.ps1

.EXAMPLE
    .\scripts\deploy-cloud-run.ps1 -ProjectId "gemini-sprints26hyd-1250" -Region "asia-south1" -ServiceName "show-me"
#>

[CmdletBinding()]
param(
    [string]$ProjectId = "",
    [string]$Region = "asia-south1",
    [string]$ServiceName = "show-me",
    [string]$SecretName = "gemini-api-key",
    [string]$RuntimeSaName = "show-me-sa",
    [int]$MinInstances = 0,
    [int]$MaxInstances = 10,
    [switch]$SkipVerify
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# Ensure execution runs from the repository root even if invoked from scripts/
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Push-Location $RepoRoot

function Write-Banner {
    param([string]$Text)
    Write-Host ""
    Write-Host "==================================================================" -ForegroundColor Cyan
    Write-Host "  $Text" -ForegroundColor Cyan
    Write-Host "==================================================================" -ForegroundColor Cyan
}

function Write-Step {
    param([string]$Number, [string]$Title)
    Write-Host ""
    Write-Host "[$Number] $Title" -ForegroundColor Blue
    Write-Host ("-" * 66) -ForegroundColor DarkGray
}

function Write-Ok {
    param([string]$Message)
    Write-Host "  [OK] $Message" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Message)
    Write-Host "  [!]  $Message" -ForegroundColor Yellow
}

function Write-Err {
    param([string]$Message)
    Write-Host "  [X]  $Message" -ForegroundColor Red
}

function Confirm-Action {
    param(
        [string]$Prompt,
        [bool]$DefaultYes = $true
    )
    $hint = if ($DefaultYes) { "[Y/n]" } else { "[y/N]" }
    $reply = Read-Host "  $Prompt $hint"
    if ([string]::IsNullOrWhiteSpace($reply)) {
        return $DefaultYes
    }
    return $reply.Trim().ToLowerInvariant() -in @("y", "yes")
}

function Resolve-GcloudPath {
    $cmd = Get-Command gcloud -ErrorAction SilentlyContinue
    if ($cmd) {
        return $cmd.Source
    }
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA "Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"),
        "C:\Program Files (x86)\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd",
        "C:\Program Files\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
    )
    foreach ($candidate in $candidates) {
        if ($candidate -and (Test-Path -LiteralPath $candidate)) {
            return $candidate
        }
    }
    return $null
}

function Read-DotEnvValue {
    param([string]$Key)
    $envPath = Join-Path $RepoRoot ".env"
    if (-not (Test-Path -LiteralPath $envPath)) {
        return ""
    }
    $lines = Get-Content -LiteralPath $envPath -Encoding UTF8
    foreach ($line in $lines) {
        $trimmed = $line.Trim()
        if ($trimmed -match "^$Key=(.*)$") {
            return $Matches[1].Trim().Trim('"').Trim("'")
        }
    }
    return ""
}

function Invoke-Gcloud {
    param(
        [string]$GcloudBin,
        [string[]]$GcloudArgs,
        [switch]$AllowFailure
    )
    $output = & $GcloudBin @GcloudArgs 2>&1
    $exitCode = $LASTEXITCODE
    if (-not $AllowFailure -and $exitCode -ne 0) {
        $text = ($output | Out-String).Trim()
        throw "gcloud failed (exit $exitCode): gcloud $($GcloudArgs -join ' ')`n$text"
    }
    return [PSCustomObject]@{
        ExitCode = $exitCode
        Output   = ($output | Out-String).Trim()
    }
}

try {
    Write-Banner "Show Me - Guided Google Cloud Run Deployment"
    Write-Host "  Workspace: $RepoRoot" -ForegroundColor DarkGray

    # ------------------------------------------------------------------
    # Step 1: Locate gcloud CLI & verify authentication
    # ------------------------------------------------------------------
    Write-Step "Step 1/8" "Verify Google Cloud CLI (gcloud) & Sign-In"

    $GcloudBin = Resolve-GcloudPath
    if (-not $GcloudBin) {
        Write-Err "Google Cloud CLI (gcloud) was not found on PATH or standard install locations."
        Write-Host "  Install it on Windows with:" -ForegroundColor White
        Write-Host "    winget install --id Google.CloudSDK" -ForegroundColor Gray
        Write-Host "  Then reopen PowerShell and re-run this script." -ForegroundColor White
        exit 1
    }
    Write-Ok "Found gcloud at: $GcloudBin"

    $authRes = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
        "auth", "list",
        "--filter=status:ACTIVE",
        "--limit=5",
        "--format=value(account)",
        "--quiet"
    )
    $activeAccount = $authRes.Output.Trim()

    if ([string]::IsNullOrWhiteSpace($activeAccount)) {
        Write-Warn "No active Google Cloud account is signed in."
        if (Confirm-Action -Prompt "Open browser to run 'gcloud auth login' now?" -DefaultYes $true) {
            & $GcloudBin auth login
            if ($LASTEXITCODE -ne 0) {
                throw "gcloud auth login did not succeed."
            }
            $authRes = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
                "auth", "list",
                "--filter=status:ACTIVE",
                "--limit=5",
                "--format=value(account)",
                "--quiet"
            )
            $activeAccount = $authRes.Output.Trim()
        } else {
            Write-Err "Authentication is required to deploy. Exiting."
            exit 1
        }
    }
    Write-Ok "Authenticated as: $activeAccount"

    # ------------------------------------------------------------------
    # Step 2: Select Project, Region & Service Name
    # ------------------------------------------------------------------
    Write-Step "Step 2/8" "Configure Target GCP Project, Region & Service Name"

    $defaultProject = $ProjectId
    if ([string]::IsNullOrWhiteSpace($defaultProject)) {
        $cfgProj = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @("config", "get-value", "core/project", "--quiet") -AllowFailure
        if ($cfgProj.ExitCode -eq 0 -and -not [string]::IsNullOrWhiteSpace($cfgProj.Output) -and $cfgProj.Output -ne "(unset)") {
            $defaultProject = $cfgProj.Output.Trim()
        }
    }
    if ([string]::IsNullOrWhiteSpace($defaultProject)) {
        $defaultProject = Read-DotEnvValue -Key "GOOGLE_CLOUD_PROJECT"
    }

    $inputProject = Read-Host "  GCP Project ID [$defaultProject]"
    if (-not [string]::IsNullOrWhiteSpace($inputProject)) {
        $ProjectId = $inputProject.Trim()
    } else {
        $ProjectId = $defaultProject
    }
    if ([string]::IsNullOrWhiteSpace($ProjectId)) {
        Write-Err "A GCP Project ID is required."
        exit 1
    }

    Write-Host "  Common Cloud Run & Firestore regions:" -ForegroundColor DarkGray
    Write-Host "    asia-south1 (Mumbai) | us-central1 (Iowa) | europe-west1 (Belgium) | asia-southeast1 (Singapore)" -ForegroundColor DarkGray
    $inputRegion = Read-Host "  Cloud Run & Firestore Region [$Region]"
    if (-not [string]::IsNullOrWhiteSpace($inputRegion)) {
        $Region = $inputRegion.Trim()
    }

    $inputService = Read-Host "  Cloud Run Service Name [$ServiceName]"
    if (-not [string]::IsNullOrWhiteSpace($inputService)) {
        $ServiceName = $inputService.Trim()
    }

    Write-Host "  Verifying access to project '$ProjectId'..." -ForegroundColor DarkGray
    $projRes = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
        "projects", "describe", $ProjectId,
        "--format=json(projectId,name,projectNumber,lifecycleState)",
        "--quiet"
    )
    $projInfo = $projRes.Output | ConvertFrom-Json
    $ProjectNumber = [string]$projInfo.projectNumber
    Write-Ok "Project verified: $($projInfo.name) ($($projInfo.projectId), #$ProjectNumber, $($projInfo.lifecycleState))"

    Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @("config", "set", "core/project", $ProjectId, "--quiet") | Out-Null
    Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @("config", "set", "run/region", $Region, "--quiet") | Out-Null

    # ------------------------------------------------------------------
    # Step 3: Enable Required Google Cloud APIs
    # ------------------------------------------------------------------
    Write-Step "Step 3/8" "Enable Required Google Cloud APIs"

    $requiredApis = @(
        "run.googleapis.com",
        "cloudbuild.googleapis.com",
        "artifactregistry.googleapis.com",
        "firestore.googleapis.com",
        "secretmanager.googleapis.com"
    )

    $enabledRes = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
        "services", "list", "--enabled",
        "--project=$ProjectId",
        "--format=value(config.name)",
        "--limit=100",
        "--quiet"
    )
    $enabledSet = @($enabledRes.Output -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    $missingApis = @($requiredApis | Where-Object { $enabledSet -notcontains $_ })

    if ($missingApis.Count -eq 0) {
        Write-Ok "All 5 required APIs are already enabled."
    } else {
        Write-Warn "APIs to enable: $($missingApis -join ', ')"
        if (Confirm-Action -Prompt "Enable these APIs on '$ProjectId' now?" -DefaultYes $true) {
            Write-Host "  Enabling APIs (this may take 20-40 seconds)..." -ForegroundColor DarkGray
            $enableArgs = @("services", "enable") + $missingApis + @("--project=$ProjectId", "--quiet")
            Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs $enableArgs | Out-Null
            Write-Ok "Required APIs enabled."
        } else {
            Write-Warn "Skipped API enablement. Deployment may fail if required APIs are disabled."
        }
    }

    # ------------------------------------------------------------------
    # Step 4: Provision Cloud Firestore (Native Mode)
    # ------------------------------------------------------------------
    Write-Step "Step 4/8" "Check / Provision Cloud Firestore (Native Mode)"

    $fsList = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
        "firestore", "databases", "list",
        "--project=$ProjectId",
        "--limit=5",
        "--format=json(name,locationId,type)",
        "--quiet"
    )
    $databases = @()
    if (-not [string]::IsNullOrWhiteSpace($fsList.Output)) {
        $parsedDbs = $fsList.Output | ConvertFrom-Json
        if ($parsedDbs -is [array]) { $databases = $parsedDbs }
        elseif ($parsedDbs) { $databases = @($parsedDbs) }
    }

    $defaultDb = @($databases | Where-Object { $_.name -like "*/databases/(default)" })
    if ($defaultDb.Count -gt 0) {
        Write-Ok "Firestore (default) database already exists in '$($defaultDb[0].locationId)' ($($defaultDb[0].type))."
    } else {
        Write-Warn "No '(default)' Firestore database found in '$ProjectId'."
        if (Confirm-Action -Prompt "Create Firestore Native database '(default)' in '$Region'?" -DefaultYes $true) {
            Write-Host "  Creating Firestore database..." -ForegroundColor DarkGray
            Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
                "firestore", "databases", "create",
                "--location=$Region",
                "--type=firestore-native",
                "--project=$ProjectId",
                "--quiet"
            ) | Out-Null
            Write-Ok "Firestore (default) Native database created in '$Region'."
        } else {
            Write-Warn "Skipped Firestore creation. Runtime writes to Firestore will fail until created."
        }
    }

    # ------------------------------------------------------------------
    # Step 5: Configure GEMINI_API_KEY in Secret Manager
    # ------------------------------------------------------------------
    Write-Step "Step 5/8" "Configure GEMINI_API_KEY in Secret Manager"

    $secList = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
        "secrets", "list",
        "--project=$ProjectId",
        "--filter=name:$SecretName",
        "--limit=10",
        "--format=value(name)",
        "--quiet"
    )
    $secretExists = ($secList.Output -split "`r?`n" | Where-Object { $_.Trim() -match "(^|/)$SecretName$" }).Count -gt 0
    $needUploadSecret = $true

    if ($secretExists) {
        Write-Ok "Secret '$SecretName' already exists in Secret Manager."
        $needUploadSecret = Confirm-Action -Prompt "Add a new version of '$SecretName'?" -DefaultYes $false
    }

    if ($needUploadSecret) {
        $apiKey = ""
        $envKey = Read-DotEnvValue -Key "GEMINI_API_KEY"
        if (-not [string]::IsNullOrWhiteSpace($envKey) -and $envKey -ne "your_gemini_api_key_here") {
            $masked = if ($envKey.Length -gt 8) { "$($envKey.Substring(0, 6))...$($envKey.Substring($envKey.Length - 4))" } else { "****" }
            if (Confirm-Action -Prompt "Use GEMINI_API_KEY from local .env ($masked)?" -DefaultYes $true) {
                $apiKey = $envKey
            }
        }

        if ([string]::IsNullOrWhiteSpace($apiKey)) {
            $secureKey = Read-Host "  Enter GEMINI_API_KEY (hidden)" -AsSecureString
            $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
            try {
                $apiKey = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr).Trim()
            } finally {
                [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
            }
        }

        if ([string]::IsNullOrWhiteSpace($apiKey)) {
            Write-Err "GEMINI_API_KEY cannot be empty."
            exit 1
        }

        $tmpKeyFile = Join-Path ([IO.Path]::GetTempPath()) ("showme-secret-" + [guid]::NewGuid().ToString() + ".tmp")
        try {
            # Write UTF-8 without BOM and without trailing newline
            $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
            [IO.File]::WriteAllText($tmpKeyFile, $apiKey, $utf8NoBom)

            if ($secretExists) {
                Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
                    "secrets", "versions", "add", $SecretName,
                    "--data-file=$tmpKeyFile",
                    "--project=$ProjectId",
                    "--quiet"
                ) | Out-Null
                Write-Ok "Added new version to secret '$SecretName'."
            } else {
                Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
                    "secrets", "create", $SecretName,
                    "--replication-policy=automatic",
                    "--data-file=$tmpKeyFile",
                    "--project=$ProjectId",
                    "--quiet"
                ) | Out-Null
                Write-Ok "Created secret '$SecretName' (version 1)."
            }
        } finally {
            if (Test-Path -LiteralPath $tmpKeyFile) {
                Remove-Item -LiteralPath $tmpKeyFile -Force -ErrorAction SilentlyContinue
            }
        }
    }

    # ------------------------------------------------------------------
    # Step 6: Configure Runtime Service Account & IAM
    # ------------------------------------------------------------------
    Write-Step "Step 6/8" "Configure Cloud Run Runtime Service Account & IAM"

    $dedicatedSaEmail = "$RuntimeSaName@$ProjectId.iam.gserviceaccount.com"
    $defaultComputeSa = "$ProjectNumber-compute@developer.gserviceaccount.com"
    $runtimeSaEmail = ""

    Write-Host "  Choose Cloud Run runtime service account:" -ForegroundColor White
    Write-Host "    [1] Dedicated least-privilege SA ($dedicatedSaEmail) - best for standard GCP projects" -ForegroundColor Gray
    Write-Host "    [2] Default Compute SA ($defaultComputeSa) - best for sprint/lab projects without project IAM permissions" -ForegroundColor Gray
    $saChoice = Read-Host "  Select option [1/2] (default: 1)"

    if ($saChoice.Trim() -eq "2") {
        $runtimeSaEmail = $defaultComputeSa
        Write-Ok "Selected default Compute service account: $runtimeSaEmail"
    } else {
        $saList = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
            "iam", "service-accounts", "list",
            "--project=$ProjectId",
            "--filter=email:$dedicatedSaEmail",
            "--limit=5",
            "--format=value(email)",
            "--quiet"
        )
        if ([string]::IsNullOrWhiteSpace($saList.Output)) {
            if (Confirm-Action -Prompt "Create dedicated service account '$RuntimeSaName'?" -DefaultYes $true) {
                Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
                    "iam", "service-accounts", "create", $RuntimeSaName,
                    "--display-name=Show Me Cloud Run Runtime",
                    "--project=$ProjectId",
                    "--quiet"
                ) | Out-Null
                Write-Ok "Created service account: $dedicatedSaEmail"
            }
        } else {
            Write-Ok "Service account already exists: $dedicatedSaEmail"
        }

        if (Confirm-Action -Prompt "Grant 'roles/datastore.user' on project '$ProjectId' to '$dedicatedSaEmail'?" -DefaultYes $true) {
            $bindFs = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
                "projects", "add-iam-policy-binding", $ProjectId,
                "--member=serviceAccount:$dedicatedSaEmail",
                "--role=roles/datastore.user",
                "--quiet"
            ) -AllowFailure

            if ($bindFs.ExitCode -eq 0) {
                Write-Ok "Granted roles/datastore.user to $dedicatedSaEmail"
                $runtimeSaEmail = $dedicatedSaEmail
            } else {
                Write-Warn "Project-level IAM update was denied (common on sprint/lab accounts)."
                if (Confirm-Action -Prompt "Fall back to default Compute SA ($defaultComputeSa) instead?" -DefaultYes $true) {
                    $runtimeSaEmail = $defaultComputeSa
                    Write-Ok "Switched runtime SA to: $runtimeSaEmail"
                } else {
                    throw "Cannot continue without Firestore IAM access for $dedicatedSaEmail."
                }
            }
        } else {
            $runtimeSaEmail = $dedicatedSaEmail
        }
    }

    if (Confirm-Action -Prompt "Grant 'roles/secretmanager.secretAccessor' on secret '$SecretName' to '$runtimeSaEmail'?" -DefaultYes $true) {
        Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
            "secrets", "add-iam-policy-binding", $SecretName,
            "--member=serviceAccount:$runtimeSaEmail",
            "--role=roles/secretmanager.secretAccessor",
            "--project=$ProjectId",
            "--quiet"
        ) | Out-Null
        Write-Ok "Granted roles/secretmanager.secretAccessor on '$SecretName' to $runtimeSaEmail"
    }

    # ------------------------------------------------------------------
    # Step 7: Deploy to Google Cloud Run
    # ------------------------------------------------------------------
    Write-Step "Step 7/8" "Build Container & Deploy to Google Cloud Run"

    Write-Host "  Deployment Summary:" -ForegroundColor White
    Write-Host "    Project:         $ProjectId" -ForegroundColor Gray
    Write-Host "    Service:         $ServiceName" -ForegroundColor Gray
    Write-Host "    Region:          $Region" -ForegroundColor Gray
    Write-Host "    Runtime SA:      $runtimeSaEmail" -ForegroundColor Gray
    Write-Host "    Access:          Public (--no-invoker-iam-check)" -ForegroundColor Gray
    Write-Host "    Firestore Env:   GOOGLE_CLOUD_PROJECT=$ProjectId" -ForegroundColor Gray
    Write-Host "    Secret Mount:    GEMINI_API_KEY=${SecretName}:latest" -ForegroundColor Gray
    Write-Host "    Scaling:         min=$MinInstances, max=$MaxInstances, --cpu-boost" -ForegroundColor Gray
    Write-Host ""

    if (-not (Confirm-Action -Prompt "Proceed with Cloud Run build and deployment now?" -DefaultYes $true)) {
        Write-Warn "Deployment cancelled by user before 'gcloud run deploy'."
        exit 0
    }

    Write-Host "  Deploying from source (Cloud Build + Cloud Run typically takes 2-4 minutes)..." -ForegroundColor DarkGray
    & $GcloudBin run deploy $ServiceName `
        --source . `
        --project=$ProjectId `
        --region=$Region `
        --service-account=$runtimeSaEmail `
        --no-invoker-iam-check `
        --set-env-vars="GOOGLE_CLOUD_PROJECT=$ProjectId" `
        --set-secrets="GEMINI_API_KEY=${SecretName}:latest" `
        --min-instances=$MinInstances `
        --max-instances=$MaxInstances `
        --cpu-boost `
        --quiet

    if ($LASTEXITCODE -ne 0) {
        throw "Cloud Run deployment failed with exit code $LASTEXITCODE."
    }

    $descRes = Invoke-Gcloud -GcloudBin $GcloudBin -GcloudArgs @(
        "run", "services", "describe", $ServiceName,
        "--project=$ProjectId",
        "--region=$Region",
        "--format=json(status.url,status.latestReadyRevisionName)",
        "--quiet"
    )
    $svcInfo = $descRes.Output | ConvertFrom-Json
    $ServiceUrl = [string]$svcInfo.status.url
    $Revision = [string]$svcInfo.status.latestReadyRevisionName

    Write-Ok "Deployed revision: $Revision"
    Write-Ok "Live Service URL:  $ServiceUrl"

    # ------------------------------------------------------------------
    # Step 8: Post-Deployment Live Verification
    # ------------------------------------------------------------------
    Write-Step "Step 8/8" "Live Post-Deployment Verification"

    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $health = Invoke-RestMethod -Uri "$ServiceUrl/api/health" -TimeoutSec 20
        Write-Ok "Health check passed: ok=$($health.ok), storage_mode=$($health.storage_mode), gemini_configured=$($health.gemini_configured)"
    } catch {
        Write-Warn "Health probe warning: $($_.Exception.Message)"
    }

    $verifyScript = Join-Path $RepoRoot "scripts\verify-demo.mjs"
    if (-not $SkipVerify -and (Test-Path -LiteralPath $verifyScript) -and (Get-Command node -ErrorAction SilentlyContinue)) {
        if (Confirm-Action -Prompt "Run the full 7-check live E2E Judge Demo verification against $ServiceUrl?" -DefaultYes $true) {
            $prevBaseUrl = $env:BASE_URL
            try {
                $env:BASE_URL = $ServiceUrl
                & node $verifyScript
                if ($LASTEXITCODE -eq 0) {
                    Write-Ok "All 7 live E2E checks passed!"
                } else {
                    Write-Warn "Some E2E checks failed (exit $LASTEXITCODE). Review output above."
                }
            } finally {
                if ($null -eq $prevBaseUrl) { Remove-Item Env:BASE_URL -ErrorAction SilentlyContinue }
                else { $env:BASE_URL = $prevBaseUrl }
            }
        }
    }

    Write-Banner "Deployment Complete!"
    Write-Host "  Open Show Me in your browser: $ServiceUrl" -ForegroundColor Green
    Write-Host ""
} finally {
    Pop-Location
}
