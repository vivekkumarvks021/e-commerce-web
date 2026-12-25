import { environment } from '@env/environment';

export function getProductImageUrl(imagePath?: string | null): string {
  if (!imagePath) {
    return '';
  }

  const fileName = imagePath.replace(/\\/g, '/').split('/').pop();

  if (!fileName || fileName === '.' || fileName === '..') {
    return '';
  }

  return `${environment.apiUrl}/public/images/${encodeURIComponent(fileName)}`;
}
