import { useState, useRef } from 'react';
import { api } from '../services/api';

interface MediaUploadProps {
  productId: number;
  onUpload: () => void;
}

export default function MediaUpload({ productId, onUpload }: MediaUploadProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    try {
      await api.uploadMedia(productId, files);
      onUpload();
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="media-upload">
      <label className="btn btn-secondary">
        {uploading ? 'Uploading...' : 'Add Photos/Videos'}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/*"
          onChange={handleUpload}
          disabled={uploading}
          style={{ display: 'none' }}
        />
      </label>
    </div>
  );
}
