import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PhotoCompressionService {
  async compress(file: File): Promise<string> {
    if (!/^image\/(jpeg|png|webp|heic|heif|avif|gif|bmp)$/i.test(file.type)) {
      throw new Error('Choose a JPEG, PNG, WebP, or HEIC photo.');
    }
    if (file.size > 12 * 1024 * 1024) {
      throw new Error('Choose a photo smaller than 12 MiB.');
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('The selected photo could not be opened.'));
        image.src = objectUrl;
      });

      const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Photo compression is unavailable on this device.');
      }

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.82, 0.7, 0.58]) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/jpeg', quality);
        });
        if (!blob) {
          throw new Error('The selected photo could not be compressed.');
        }
        if (blob.size <= 768 * 1024) {
          return await this.readAsDataUrl(blob);
        }
      }
      throw new Error('Choose a smaller photo. Photos must be under 768 KiB after compression.');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  private readAsDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('The selected photo could not be read.'));
        }
      };
      reader.onerror = () => reject(reader.error ?? new Error('The selected photo could not be read.'));
      reader.readAsDataURL(blob);
    });
  }
}
