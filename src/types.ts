export interface SrtBlock {
  id: number;
  start: number;
  end: number;
  text: string;
}

export interface SrtToken {
  word: string;
  normalized: string;
  blockIndex: number;
  charStartOffset: number;
  charEndOffset: number;
}

export interface TxtToken {
  word: string;
  normalized: string;
  lineIndex: number;
}

export interface AlignmentMatch {
  txtIdx: number;
  srtIdx: number;
}
