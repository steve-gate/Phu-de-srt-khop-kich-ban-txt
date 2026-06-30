import React, { useState } from 'react';
import { UploadCloud, FileText, Settings, Download, Play, RefreshCw } from 'lucide-react';
import { processAlignment } from '../lib/srtAligner';

export default function SrtEditor() {
  const [srtInput, setSrtInput] = useState<string>('');
  const [txtInput, setTxtInput] = useState<string>('');
  const [resultSrt, setResultSrt] = useState<string>('');
  const [bridgeGaps, setBridgeGaps] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: React.Dispatch<React.SetStateAction<string>>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => setter(e.target?.result as string || '');
    reader.readAsText(file);
    // Reset file input so same file can be loaded again if needed
    e.target.value = '';
  };

  const handleProcess = () => {
    setIsProcessing(true);
    // Use short timeout to allow UI to show loading state if data is large
    setTimeout(() => {
      try {
        const alignedStr = processAlignment(srtInput, txtInput, bridgeGaps);
        setResultSrt(alignedStr);
      } catch (e) {
        console.error(e);
        alert('An error occurred during alignment. Check the console for details.');
      } finally {
        setIsProcessing(false);
      }
    }, 50);
  };

  const downloadSrt = () => {
    if (!resultSrt) return;
    const blob = new Blob([resultSrt], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aligned_subtitles.srt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-screen w-full flex flex-col bg-[#0B0C0E] text-[#D1D5DB] font-sans overflow-hidden">
      
      {/* Header */}
      <header className="h-14 bg-[#15171C] border-b border-[#2D2F36] flex items-center justify-between px-4 sm:px-6 shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 bg-indigo-600 rounded-md flex items-center justify-center font-bold text-white text-xs">SA</div>
          <div>
            <h1 className="text-sm font-semibold tracking-wider uppercase text-white">Subtitle Script Aligner</h1>
            <p className="text-[10px] text-[#6B7280] hidden sm:block">Merge fractured .srt into continuous blocks</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <label className="flex items-center space-x-2 cursor-pointer border-r border-[#2D2F36] pr-4">
            <input 
              type="checkbox" 
              className="w-4 h-4 text-indigo-600 bg-[#1F2128] border-gray-600 rounded focus:ring-indigo-500 focus:ring-offset-[#0B0C0E]"
              checked={bridgeGaps}
              onChange={e => setBridgeGaps(e.target.checked)}
            />
            <span className="text-xs font-medium text-[#9CA3AF] flex items-center gap-1.5">
              Fill Gaps
              <span className="text-[#6B7280] text-[10px] hidden md:inline">(up to 2s)</span>
            </span>
          </label>

          <button
            onClick={handleProcess}
            disabled={!srtInput || !txtInput || isProcessing}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-900/50 disabled:text-indigo-300 disabled:cursor-not-allowed text-white text-xs font-bold px-5 py-1.5 rounded shadow-lg shadow-indigo-900/20 flex items-center gap-2 transition-colors"
          >
            {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>Process</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 flex overflow-hidden">
        <div className={`flex-1 grid grid-cols-1 ${resultSrt ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} divide-y lg:divide-y-0 lg:divide-x divide-[#2D2F36] overflow-hidden`}>
          
          {/* SRT Input Column */}
          <div className="flex flex-col bg-[#0F1115] h-full overflow-hidden">
            <div className="p-3 bg-[#15171C] border-b border-[#2D2F36] flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2 text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider">
                <FileText className="w-3.5 h-3.5" />
                <span>Original Subtitle (.srt)</span>
              </div>
              <label className="cursor-pointer bg-[#2D2F36] hover:bg-[#3D3F46] text-[#D1D5DB] px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wide flex items-center space-x-1.5 border border-[#3D3F46] transition-colors">
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload</span>
                <input type="file" accept=".srt,.txt" className="hidden" onChange={(e) => handleFileUpload(e, setSrtInput)} />
              </label>
            </div>
            <textarea
              className="flex-1 w-full p-4 resize-none focus:outline-none bg-transparent text-white font-mono text-[13px] leading-relaxed break-normal whitespace-pre selection:bg-indigo-500/30"
              placeholder="Paste original .srt here..."
              value={srtInput}
              onChange={e => setSrtInput(e.target.value)}
            />
          </div>

          {/* TXT Input Column */}
          <div className="flex flex-col bg-[#0F1115] h-full overflow-hidden">
            <div className="p-3 bg-[#15171C] border-b border-[#2D2F36] flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2 text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider">
                <FileText className="w-3.5 h-3.5" />
                <span>Script Text (.txt)</span>
              </div>
              <label className="cursor-pointer bg-[#2D2F36] hover:bg-[#3D3F46] text-[#D1D5DB] px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wide flex items-center space-x-1.5 border border-[#3D3F46] transition-colors">
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload</span>
                <input type="file" accept=".txt,.srt" className="hidden" onChange={(e) => handleFileUpload(e, setTxtInput)} />
              </label>
            </div>
            <textarea
              className="flex-1 w-full p-4 resize-none focus:outline-none bg-transparent text-white font-sans text-sm leading-relaxed break-normal whitespace-pre selection:bg-indigo-500/30"
              placeholder="Paste full sentences here..."
              value={txtInput}
              onChange={e => setTxtInput(e.target.value)}
            />
          </div>

          {/* Result Output Column */}
          {resultSrt && (
            <div className="flex flex-col bg-[#0F1115] h-full overflow-hidden animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="p-3 bg-[#15171C] border-b border-[#2D2F36] flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-2 text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Aligned Output (.srt)</span>
                </div>
                <button 
                  onClick={downloadSrt}
                  className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wide flex items-center space-x-1.5 border border-emerald-500/30 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
              <textarea
                readOnly
                className="flex-1 w-full p-4 resize-none focus:outline-none bg-transparent text-[#9CA3AF] focus:text-white font-mono text-[13px] leading-relaxed break-normal whitespace-pre selection:bg-emerald-500/30"
                value={resultSrt}
              />
            </div>
          )}

        </div>
      </main>

      {/* Footer */}
      <footer className="h-8 bg-[#15171C] border-t border-[#2D2F36] flex items-center justify-between px-4 text-[10px] text-[#6B7280] font-mono shrink-0">
        <div>UTF-8 | SubRip Format | ALIGNMENT TOOL</div>
        <div className="flex items-center gap-6">
          {isProcessing ? (
            <span className="text-amber-500 animate-pulse">Processing...</span>
          ) : resultSrt ? (
            <span className="text-emerald-500">Ready to Export</span>
          ) : (
            <span>Waiting for input</span>
          )}
        </div>
      </footer>
    </div>
  );
}
