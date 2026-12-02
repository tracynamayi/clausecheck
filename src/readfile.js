// Reads .txt, .md, .docx and .pdf files ENTIRELY IN THE BROWSER. Nothing is uploaded.
const MAX_CHARS = 60000;
const clean = (s) => s.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

async function readPdf(file) {
  const pdfjs = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  } catch (e) {
    if (e && e.name === "PasswordException") throw new Error("This PDF is password protected. Remove the password and try again.");
    throw new Error("Could not read this PDF.");
  }
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    pages.push(content.items.map((it) => it.str + (it.hasEOL ? "\n" : " ")).join(""));
  }
  return pages.join("\n\n");
}

async function readDocx(file) {
  const m = await import("mammoth");
  const mammoth = m.default || m;
  const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return value;
}

export async function readContractFile(file) {
  const name = file.name.toLowerCase();
  let text;
  if (name.endsWith(".txt") || name.endsWith(".md")) {
    if (file.size > 500000) throw new Error("Text file too large. Use a file under 500 KB.");
    text = await file.text();
  } else if (name.endsWith(".docx")) {
    if (file.size > 10_000_000) throw new Error("File too large. Use a file under 10 MB.");
    text = await readDocx(file);
  } else if (name.endsWith(".pdf")) {
    if (file.size > 10_000_000) throw new Error("File too large. Use a file under 10 MB.");
    text = await readPdf(file);
  } else {
    throw new Error("Unsupported file. Use .pdf, .docx, .txt or .md. (For an old .doc file, save it as .docx first.)");
  }
  text = clean(text);
  if (text.length < 40) throw new Error("No readable text found. If this is a scanned PDF or photo, it needs OCR, which this demo does not do. Paste the text instead.");
  const truncated = text.length > MAX_CHARS;
  return { text: truncated ? text.slice(0, MAX_CHARS) : text, truncated };
}