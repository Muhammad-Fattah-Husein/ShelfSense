import { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ChefHat,
  ImagePlus,
  Loader2,
  ScanLine,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';

const BASE_URL = import.meta.env.BASE_URL || '/';

export const SAMPLE_PHOTOS = [
  {
    id: 'fridge-basics',
    title: 'Fridge Basics',
    subtitle: 'Eggs, greens, dairy',
    src: `${BASE_URL}samples/fridge-basics.jpg`,
  },
  {
    id: 'veggie-counter',
    title: 'Veggie Counter',
    subtitle: 'Fresh produce medley',
    src: `${BASE_URL}samples/veggie-counter.jpg`,
  },
  {
    id: 'pantry-pasta',
    title: 'Pantry Pasta',
    subtitle: 'Dry staples & tomatoes',
    src: `${BASE_URL}samples/pantry-pasta.jpg`,
  },
];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function PhotoScannerCard({
  normalizedImage = null,
  selectedSampleId = null,
  isNormalizing = false,
  isScanning = false,
  scanError = null,
  localAiStatus = 'unavailable',
  isOnline = true,
  maxImageDimension = 1024,
  onSelectFile,
  onSelectSample,
  onScan,
  onClear,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (file) {
      onSelectFile?.(file);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    handleFiles(event.dataTransfer?.files);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const savingsPct =
    normalizedImage &&
    normalizedImage.originalBytes > 0 &&
    normalizedImage.byteSize < normalizedImage.originalBytes
      ? Math.round(
          ((normalizedImage.originalBytes - normalizedImage.byteSize) /
            normalizedImage.originalBytes) *
            100
        )
      : 0;

  const cannotScanOffline = !isOnline && localAiStatus !== 'available';

  return (
    <section
      aria-labelledby="scanner-heading"
      className="rounded-2xl border border-white/10 bg-[#141518] p-5 sm:p-7 shadow-xl shadow-black/30"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E89B4C]/30 bg-[#E89B4C]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#F5B971]">
              <ChefHat className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
              <span>Kitchen Copilot</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              <span>Stage 1 · Private On-Device Scan</span>
            </span>
          </div>

          <h1
            id="scanner-heading"
            className="mt-3 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl"
          >
            What would you like to cook today?
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
            Snap your fridge shelf or countertop. Photos are resized and JPEG-normalized locally before scanning on-device with Gemini Nano.
          </p>
        </div>

        {normalizedImage && onClear && (
          <button
            type="button"
            onClick={onClear}
            disabled={isScanning || isNormalizing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1C1E22] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:text-zinc-100 disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear Photo</span>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />

      {!normalizedImage ? (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center transition-all ${
            isDragging
              ? 'border-[#E89B4C] bg-[#E89B4C]/8'
              : 'border-white/15 bg-[#101114] hover:border-white/25'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/12 bg-[#1C1E22] shadow-lg shadow-black/30">
            {isNormalizing ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#E89B4C]" aria-hidden="true" />
            ) : (
              <UploadCloud className="h-5 w-5 text-[#E89B4C]" aria-hidden="true" />
            )}
          </div>

          <p className="mt-3.5 text-sm font-medium text-zinc-100">
            {isNormalizing
              ? 'Normalizing photo client-side...'
              : 'Drag and drop a fridge or pantry photo here'}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Supports JPG, PNG, or WebP. Automatically scaled to {maxImageDimension}px max JPEG.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isNormalizing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#1C1E22] px-4 py-2 text-xs font-medium text-zinc-100 transition-colors hover:border-white/25 hover:bg-[#24272D] disabled:opacity-50 cursor-pointer"
            >
              <ImagePlus className="h-4 w-4 text-[#E89B4C]" aria-hidden="true" />
              <span>Choose Photo</span>
            </button>

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={isNormalizing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#1C1E22] px-4 py-2 text-xs font-medium text-zinc-100 transition-colors hover:border-white/25 hover:bg-[#24272D] disabled:opacity-50 cursor-pointer"
            >
              <Camera className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Use Camera</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-white/12 bg-[#101114]">
          <div className="relative aspect-video max-h-80 w-full overflow-hidden bg-[#0B0B0D]">
            <img
              src={normalizedImage.previewDataUrl}
              alt="Normalized ingredient photo preview"
              className="h-full w-full object-contain"
            />
            {isNormalizing && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#0B0B0D]/80 backdrop-blur-xs">
                <div className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#1C1E22] px-3.5 py-2 text-xs font-medium text-zinc-100 shadow-lg">
                  <Loader2 className="h-4 w-4 animate-spin text-[#E89B4C]" aria-hidden="true" />
                  <span>Normalizing JPEG...</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#141518] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 font-mono text-zinc-200">
              <span>
                {normalizedImage.width} x {normalizedImage.height}
              </span>
              <span className="text-zinc-600">·</span>
              <span className="font-semibold text-emerald-400">
                {formatBytes(normalizedImage.byteSize)} JPEG
              </span>
              {normalizedImage.originalBytes > 0 && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span className="text-zinc-400">
                    Original {formatBytes(normalizedImage.originalBytes)}
                    {savingsPct > 0 ? ` (-${savingsPct}%)` : ''}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isScanning || isNormalizing}
                className="text-xs font-medium text-zinc-400 underline underline-offset-2 transition-colors hover:text-[#E89B4C] cursor-pointer"
              >
                Replace
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Featured Kitchen Presets
          </p>
          <span className="text-[11px] text-zinc-500">Select a sample to test instant scan</span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SAMPLE_PHOTOS.map((sample) => {
            const isSelected = selectedSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample?.(sample)}
                disabled={isNormalizing || isScanning}
                className={`group relative h-32 overflow-hidden rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-50 ${
                  isSelected
                    ? 'border-[#E89B4C] ring-2 ring-[#E89B4C]/35 shadow-lg shadow-[#E89B4C]/10'
                    : 'border-white/10 bg-[#101114] hover:border-white/25'
                }`}
              >
                <img
                  src={sample.src}
                  alt={sample.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/95 via-[#0B0B0D]/45 to-black/15"
                />

                <div className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-white/15 bg-[#0B0B0D]/75 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FDE68A] backdrop-blur-md">
                    Instant Scan
                  </span>
                  {isSelected && (
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E89B4C] text-[#0B0B0D] shadow-sm">
                      <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <div className="absolute inset-x-3.5 bottom-3">
                  <p className="truncate text-sm font-semibold tracking-tight text-white">
                    {sample.title}
                  </p>
                  <p className="truncate text-xs text-zinc-300">{sample.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {cannotScanOffline && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-3.5 py-2.5 text-xs text-[#F5B971]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            You are offline and Chrome on-device Gemini Nano is unavailable on this browser. Reconnect to use Cloud Fallback scanning.
          </span>
        </div>
      )}

      {scanError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-3.5 py-2.5 text-xs text-[#F5B971]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{scanError}</span>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span>
            {localAiStatus === 'available'
              ? 'Prefers On-Device Gemini Nano (zero upload latency)'
              : 'Automatically routes to Cloud Fallback if local AI is unavailable'}
          </span>
        </div>

        <button
          type="button"
          onClick={onScan}
          disabled={!normalizedImage || isNormalizing || isScanning || cannotScanOffline}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E89B4C] px-5 py-2.5 text-sm font-semibold text-[#0B0B0D] shadow-lg shadow-[#E89B4C]/15 transition-colors hover:bg-[#F0AD64] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 disabled:shadow-none cursor-pointer"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Scanning...</span>
            </>
          ) : (
            <>
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              <span>Scan Ingredients</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}

export default PhotoScannerCard;
