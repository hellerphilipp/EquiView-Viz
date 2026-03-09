import React, { useCallback, useState } from 'react';
import { Upload } from 'lucide-react';
import type { RideExport } from '../types';

interface Props {
  onLoad: (data: RideExport) => void;
}

export default function FileImport({ onLoad }: Props) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback((file: File) => {
    setError(null);
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const data = JSON.parse(e.target?.result as string) as RideExport;
        if (!data.ride || !data.horse) throw new Error('Invalid ride export format');
        onLoad(data);
      } catch (err) {
        setError((err as Error).message);
      }
    };
    reader.readAsText(file);
  }, [onLoad]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  return (
    <div className="flex items-center justify-center min-h-screen p-8">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">EquiView Analyzer</h1>
          <p className="text-slate-400">Import a ride export to begin analysis</p>
        </div>
        <label
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center gap-4 p-12 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
            dragging
              ? 'border-blue-400 bg-blue-950/30'
              : 'border-slate-600 bg-slate-800/50 hover:border-slate-400 hover:bg-slate-800'
          }`}
        >
          <input
            type="file"
            accept=".json"
            className="hidden"
            onChange={onInputChange}
          />
          <Upload className={`w-10 h-10 ${dragging ? 'text-blue-400' : 'text-slate-400'}`} />
          <div className="text-center">
            <p className="text-white font-medium">Drop your ride JSON here</p>
            <p className="text-slate-400 text-sm mt-1">or click to browse</p>
          </div>
          <span className="text-xs text-slate-500">ride-*.json</span>
        </label>
        {error && (
          <div className="mt-4 p-3 bg-red-900/40 border border-red-700 rounded-lg text-red-300 text-sm">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
