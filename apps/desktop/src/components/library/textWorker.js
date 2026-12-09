// MD5 (F20.4): the words of a Word, Excel or PowerPoint file, read away from the screen so it never stands still.
import { officeWords } from "../../../../../packages/core/src/library/words";

self.onmessage = async (e) => {
  const { id, bytes, ext } = e.data;
  try { self.postMessage({ id, words: await officeWords(new Uint8Array(bytes), ext) }); }
  catch { self.postMessage({ id, words: "" }); }   // a damaged or oversized file: found by its name only
};
