# Downloads the local embedding model Performance indexes free text with (B-147): multilingual-e5-small,
# quantized ONNX (~120 MB) and its SentencePiece tokenizer, into %LOCALAPPDATA%\Fusion\models.
# Idempotent; without the model Performance runs normally and the assistant's text search is off.
param([string]$Directory = (Join-Path $env:LOCALAPPDATA 'Fusion\models\multilingual-e5-small'))
$ErrorActionPreference = 'Stop'
$base = 'https://huggingface.co/Xenova/multilingual-e5-small/resolve/main'
$files = @{ 'model_quantized.onnx' = 'onnx/model_quantized.onnx'; 'sentencepiece.bpe.model' = 'sentencepiece.bpe.model' }
New-Item -ItemType Directory -Force $Directory | Out-Null
foreach ($name in $files.Keys) {
    $target = Join-Path $Directory $name
    if (Test-Path $target) { Write-Host "have $name"; continue }
    Write-Host "downloading $name"
    Invoke-WebRequest -Uri "$base/$($files[$name])" -OutFile "$target.part"
    Move-Item "$target.part" $target
}
Write-Host "model in $Directory"
