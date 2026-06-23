import { AlignmentMatch, SrtBlock, SrtToken, TxtToken } from "../types";

export function parseSrtRobust(text: string): SrtBlock[] {
  const blocks: SrtBlock[] = [];
  const lines = text.split(/\r?\n/);
  
  let i = 0;
  let id = 1;
  while (i < lines.length) {
    let line = lines[i].trim();
    if (!line) { 
      i++; 
      continue; 
    }
    
    // Check if it's a numeric ID
    if (/^\d+$/.test(line)) {
      i++;
      line = (lines[i] || "").trim();
    }
    
    // Check for timeline
    if (line && line.includes("-->")) {
      const parts = line.split("-->");
      const start = timeToMs(parts[0]);
      const end = timeToMs(parts[1]);
      i++;
      
      let blockText = [];
      while (i < lines.length && lines[i].trim() !== "") {
        blockText.push(lines[i].trim());
        i++;
      }
      
      blocks.push({
        id: id++,
        start,
        end,
        text: blockText.join("\n")
      });
    } else {
      i++;
    }
  }
  return blocks;
}

function timeToMs(timeStr: string) {
  const match = timeStr.trim().match(/(\d+):(\d+):(\d+)[,\.](\d+)/);
  if (!match) return 0;
  const [_, h, m, s, ms] = match;
  return +h * 3600000 + +m * 60000 + +s * 1000 + +ms;
}

function msToTime(duration: number) {
  const d = Math.max(0, duration);
  const ms = Math.floor(d % 1000);
  const totalSecs = Math.floor(d / 1000);
  const s = totalSecs % 60;
  const m = Math.floor(totalSecs / 60) % 60;
  const h = Math.floor(totalSecs / 3600);
  const pad = (n: number, z: number) => String(n).padStart(z, "0");
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(ms, 3)}`;
}

export function writeSrt(blocks: SrtBlock[]) {
  return blocks.map((b, i) => {
    return `${i + 1}\n${msToTime(b.start)} --> ${msToTime(b.end)}\n${b.text}`;
  }).join("\n\n") + "\n";
}

export function tokenizeSrt(blocks: SrtBlock[]): SrtToken[] {
  const tokens: SrtToken[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const regex = /\S+/g;
    let match;
    while ((match = regex.exec(block.text)) !== null) {
      let rawWord = match[0];
      let normalized = rawWord.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
      if (normalized.length > 0) {
        tokens.push({
          word: rawWord,
          normalized,
          blockIndex: i,
          charStartOffset: match.index,
          charEndOffset: match.index + rawWord.length
        });
      }
    }
  }
  return tokens;
}

export function tokenizeTxt(lines: string[]): TxtToken[] {
  const tokens: TxtToken[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const regex = /\S+/g;
    let match;
    while ((match = regex.exec(line)) !== null) {
      let rawWord = match[0];
      let normalized = rawWord.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
      if (normalized.length > 0) {
        tokens.push({
          word: rawWord,
          normalized,
          lineIndex: i
        });
      }
    }
  }
  return tokens;
}

export function align(txtTokens: TxtToken[], srtTokens: SrtToken[]): AlignmentMatch[] {
  const matches: AlignmentMatch[] = [];
  let srtIdx = 0;
  
  for (let txtIdx = 0; txtIdx < txtTokens.length; txtIdx++) {
    let bestMatchSrtIdx = -1;
    
    // search window forwards and slightly backwards
    for (let d = 0; d < 100; d++) {
      if (srtIdx + d < srtTokens.length) {
        if (txtTokens[txtIdx].normalized === srtTokens[srtIdx + d].normalized) {
          bestMatchSrtIdx = srtIdx + d;
          break;
        }
      }
      if (d > 0 && d <= 5 && srtIdx - d >= 0) {
        if (txtTokens[txtIdx].normalized === srtTokens[srtIdx - d].normalized) {
          bestMatchSrtIdx = srtIdx - d;
          break;
        }
      }
    }
    
    if (bestMatchSrtIdx !== -1) {
      matches.push({ txtIdx, srtIdx: bestMatchSrtIdx });
      srtIdx = Math.max(srtIdx, bestMatchSrtIdx + 1);
    }
  }
  return matches;
}

export function determineTimes(
  txtLines: string[], 
  matches: AlignmentMatch[], 
  txtTokens: TxtToken[], 
  srtTokens: SrtToken[], 
  srtBlocks: SrtBlock[]
): SrtBlock[] {
  const lineMatchedTokens: SrtToken[][] = Array.from({ length: txtLines.length }, () => []);
  
  for (const match of matches) {
    const lineIndex = txtTokens[match.txtIdx].lineIndex;
    lineMatchedTokens[lineIndex].push(srtTokens[match.srtIdx]);
  }
  
  const blockTokens: SrtToken[][] = Array.from({ length: srtBlocks.length }, () => []);
  for (const t of srtTokens) {
    blockTokens[t.blockIndex].push(t);
  }
  
  const results: SrtBlock[] = [];
  
  for (let i = 0; i < txtLines.length; i++) {
    const mappedTokens = lineMatchedTokens[i];
    if (mappedTokens.length === 0) {
      // Cast as any because we temporally allow nulls to fill them later
      results.push(null as any);
      continue;
    }
    
    const firstT = mappedTokens[0];
    const firstB = srtBlocks[firstT.blockIndex];
    const bFirstTokens = blockTokens[firstT.blockIndex];
    let start = 0;
    if (bFirstTokens.length > 0 && bFirstTokens[0] === firstT) {
       start = firstB.start;
    } else {
       const startRatio = firstT.charStartOffset / Math.max(1, firstB.text.length);
       start = firstB.start + (firstB.end - firstB.start) * startRatio;
    }
    
    const lastT = mappedTokens[mappedTokens.length - 1];
    const lastB = srtBlocks[lastT.blockIndex];
    const bLastTokens = blockTokens[lastT.blockIndex];
    let end = 0;
    if (bLastTokens.length > 0 && bLastTokens[bLastTokens.length - 1] === lastT) {
       end = lastB.end;
    } else {
       const endRatio = lastT.charEndOffset / Math.max(1, lastB.text.length);
       end = lastB.start + (lastB.end - lastB.start) * endRatio;
    }
    
    results.push({ id: 0, start, end, text: txtLines[i] });
  }
  
  // Fill nulls
  for (let i = 0; i < results.length; i++) {
    if (!results[i]) {
       let prev = null;
       for (let j = i - 1; j >= 0; j--) if (results[j]) { prev = results[j]; break; }
       let next = null;
       for (let j = i + 1; j < results.length; j++) if (results[j]) { next = results[j]; break; }
       
       let start = 0, end = 0;
       if (prev && next) {
          start = prev.end;
          end = next.start;
       } else if (prev) {
          start = prev.end;
          end = prev.end + 2000;
       } else if (next) {
          start = Math.max(0, next.start - 2000);
          end = next.start;
       }
       results[i] = { id: 0, start, end, text: txtLines[i] };
    }
  }
  
  // Prevent overlap
  for (let i = 0; i < results.length - 1; i++) {
     if (results[i] && results[i+1]) {
        if (results[i].end > results[i+1].start) {
           const mid = (results[i].end + results[i+1].start) / 2;
           results[i].end = mid;
           results[i+1].start = mid;
        }
     }
  }
  
  return results as SrtBlock[];
}

export function processAlignment(srtText: string, txtText: string, bridgeGap: boolean): string {
  const srtBlocks = parseSrtRobust(srtText);
  const txtLines = txtText.split(/\r?\n/).map(l => l.trim()).filter(l => l);

  if (srtBlocks.length === 0 || txtLines.length === 0) return "";

  const srtTokens = tokenizeSrt(srtBlocks);
  const txtTokens = tokenizeTxt(txtLines);

  const matches = align(txtTokens, srtTokens);
  const newBlocks = determineTimes(txtLines, matches, txtTokens, srtTokens, srtBlocks);

  // Extend end time up to the start of the next subtitle to fill gaps
  if (bridgeGap) {
    for (let i = 0; i < newBlocks.length - 1; i++) {
        if (newBlocks[i] && newBlocks[i+1]) {
            const gap = newBlocks[i+1].start - newBlocks[i].end;
            // Bridge gap up to 2 seconds
            if (gap > 0 && gap <= 2000) {
                newBlocks[i].end = newBlocks[i+1].start;
            }
        }
    }
  }

  // Ensure times are safe numbers
  newBlocks.forEach(b => {
      b.start = Math.round(b.start);
      b.end = Math.round(b.end);
      if (b.end <= b.start) b.end = b.start + 100; 
  });

  return writeSrt(newBlocks);
}
