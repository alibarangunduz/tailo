import { extractText, getDocumentProxy } from 'unpdf';

export async function parsePDF(buffer: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  // mergePages would collapse every line break into a space, turning the CV
  // into one long paragraph, so join the pages here instead.
  const { text } = await extractText(pdf, { mergePages: false });
  return text.join('\n').trim();
}
