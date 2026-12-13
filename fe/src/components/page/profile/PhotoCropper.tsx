import React, { useState, useCallback } from 'react';
import Cropper from 'react-easy-crop';
import { Button } from '@/components/atoms';
import getCroppedImg from '@/utils/cropImage';
import { Loader2 } from 'lucide-react';

interface PhotoCropperProps {
  imageSrc: string;
  onCropComplete: (croppedBlob: Blob) => void | Promise<void>;
  onCancel: () => void;
  isUploading?: boolean;
}

export function PhotoCropper({
  imageSrc,
  onCropComplete,
  onCancel,
  isUploading,
}: PhotoCropperProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);

  const onCropCompleteHandler = useCallback(
    (_croppedArea: unknown, areaPixels: { x: number; y: number; width: number; height: number }) => {
      setCroppedAreaPixels(areaPixels);
    },
    [],
  );

  const handleApply = async () => {
    if (!croppedAreaPixels) return;
    setCropError(null);
    try {
      const croppedBlob = await getCroppedImg(imageSrc, croppedAreaPixels);
      if (!croppedBlob) {
        setCropError('Gagal memproses gambar. Silakan pilih foto lain.');
        return;
      }
      await onCropComplete(croppedBlob);
    } catch {
      setCropError('Format gambar tidak dapat diproses oleh browser. Gunakan JPG, PNG, atau WebP.');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-64 sm:h-80 w-full bg-black/10 rounded-xl overflow-hidden">
        <Cropper
          image={imageSrc}
          crop={crop}
          zoom={zoom}
          aspect={1}
          onCropChange={setCrop}
          onCropComplete={onCropCompleteHandler}
          onZoomChange={setZoom}
          cropShape="round"
          showGrid={false}
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground w-12">Zoom</span>
        <input
          type="range"
          value={zoom}
          min={1}
          max={3}
          step={0.1}
          aria-labelledby="Zoom"
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer"
        />
      </div>

      {cropError && <p className="text-xs text-destructive">{cropError}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel} disabled={isUploading}>
          Batal
        </Button>
        <Button onClick={handleApply} disabled={isUploading}>
          {isUploading && <Loader2 className="mr-2 size-4 animate-spin" />}
          Terapkan
        </Button>
      </div>
    </div>
  );
}
