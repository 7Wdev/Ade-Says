# Portable, project-local dependencies for word timing on Windows with NVIDIA CUDA.
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '../../.cache/align'
New-Item -ItemType Directory -Force -Path $root | Out-Null
$release = 'https://github.com/0xShug0/audio.cpp/releases/download/v0.9.8-mr3-acemusic/audio-v0.9.8-mr3-acemusic'

function Get-VerifiedAsset($url, $name, $digest) {
    $path = Join-Path $root $name
    if (!(Test-Path -LiteralPath $path) -or (Get-FileHash -LiteralPath $path).Hash -ne $digest) {
        curl.exe --retry 3 -fsSL $url -o $path
        if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $path).Hash -ne $digest) {
            throw "Download or SHA-256 verification failed for $name"
        }
    }
    if ($name.EndsWith('.zip')) {
        Expand-Archive -LiteralPath $path -DestinationPath (Join-Path $root runtime) -Force
    }
}

Get-VerifiedAsset "$release-bin-windows-x64-cuda13.3.zip" 'cli.zip' '4483603b89947f53c26b85a94a23dd4281ded7e20a105741b98bdef5760920e9'
Get-VerifiedAsset "$release-cudart-windows-x64-cuda13.3.zip" 'cuda.zip' '995d2dc2525d7672cb3b763efa6448939a5a0ad9bd23b8ddf977f03a0a993472'
Get-VerifiedAsset 'https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Cohere-Transcribe-2-GGUF/cohere-transcribe-2.0-q8_0.gguf' 'align.gguf' 'a06f3d11426cc7bc380d056bb97f6e66dc6d34a0a0bbbca5b0426612ca5c03c4'
