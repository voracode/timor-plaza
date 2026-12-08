import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strToU8, zipSync } from "fflate";
import { ApiError } from "@/lib/http/errors";
import {
  DOCUMENT_MAX_BYTES,
  IMAGE_MAX_BYTES,
  safeOriginalName,
  validateUpload,
  type UploadKind,
} from "./upload-validation";

// ─── Fixtures: tiny but genuine files ────────────────────────────────────────

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0x1a, 0, 0, 0]), Buffer.from("WEBPVP8 "), Buffer.alloc(18)]);
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");
const PDF_WITH_JS = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>\nendobj\n%%EOF\n");
const SVG = Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#E5322E"/></svg>');
const DOCX = Buffer.from(
  zipSync({
    "[Content_Types].xml": strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    "_rels/.rels": strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    "word/document.xml": strToU8('<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>CV</w:t></w:r></w:p></w:body></w:document>'),
  }),
);

function file(name: string, data: Buffer | string, type = ""): Parameters<typeof validateUpload>[0] {
  const buf = typeof data === "string" ? Buffer.from(data) : data;
  return {
    name,
    type,
    size: buf.length,
    arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
  };
}

async function rejects(promise: Promise<unknown>, status: number, message?: RegExp) {
  await assert.rejects(promise, (err: unknown) => {
    assert.ok(err instanceof ApiError, `expected ApiError, got ${String(err)}`);
    assert.equal(err.status, status, err.message);
    if (message) assert.match(err.message, message);
    return true;
  });
}

const ok = (name: string, data: Buffer | string, kind: UploadKind, type = "") =>
  validateUpload(file(name, data, type), kind);

describe("accepts genuine files", () => {
  it("PNG, JPEG and WebP logos; stored ext comes from the content", async () => {
    assert.equal((await ok("logo.png", PNG, "logo", "image/png")).ext, "png");
    const jpeg = await ok("photo.jpeg", JPEG, "logo", "image/jpeg");
    assert.equal(jpeg.ext, "jpg"); // .jpeg is normalised to .jpg
    assert.equal(jpeg.contentType, "image/jpeg");
    assert.equal((await ok("x.webp", WEBP, "logo", "image/webp")).ext, "webp");
  });

  it("a clean SVG logo", async () => {
    const out = await ok("brand.svg", SVG, "logo", "image/svg+xml");
    assert.equal(out.ext, "svg");
    assert.equal(out.contentType, "image/svg+xml");
  });

  it("PDF and DOCX résumés", async () => {
    assert.equal((await ok("cv.pdf", PDF, "resume", "application/pdf")).ext, "pdf");
    const docx = await ok(
      "cv.docx",
      DOCX,
      "resume",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    assert.equal(docx.ext, "docx");
  });

  it("tolerates an empty / generic declared MIME type", async () => {
    assert.equal((await ok("cv.pdf", PDF, "resume", "")).ext, "pdf");
    assert.equal((await ok("cv.pdf", PDF, "resume", "application/octet-stream")).ext, "pdf");
  });

  it("returns a display-safe original name", async () => {
    const out = await ok("..\\..\\evil/ my cv?.pdf", PDF, "resume");
    assert.equal(out.originalName, "my cv_.pdf");
  });
});

describe("rejects disguised and dangerous files", () => {
  it("a PDF renamed to .png (extension ≠ content)", async () => {
    await rejects(ok("logo.png", PDF, "logo"), 415);
  });

  it("a PNG renamed to .pdf", async () => {
    await rejects(ok("cv.pdf", PNG, "resume"), 415);
  });

  it("a Windows executable renamed to .png", async () => {
    await rejects(ok("logo.png", Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200, 1)]), "logo"), 415);
  });

  it("HTML renamed to .png / .svg", async () => {
    await rejects(ok("logo.png", "<html><script>alert(1)</script></html>", "logo"), 415);
    await rejects(ok("logo.svg", "<html><body>hi</body></html>", "logo"), 415, /not a valid SVG/);
  });

  it("claimed MIME that contradicts the content", async () => {
    await rejects(ok("logo.png", PNG, "logo", "image/jpeg"), 415, /Declared content type/);
  });

  it("disallowed extensions (.exe, .html, .docm, no extension)", async () => {
    await rejects(ok("run.exe", PNG, "logo"), 415);
    await rejects(ok("page.html", "<p>", "logo"), 415);
    await rejects(ok("macro.docm", DOCX, "resume"), 415);
    await rejects(ok("noextension", PNG, "logo"), 415);
  });

  it("a DOCX where only PDFs are allowed, and SVG where only rasters are", async () => {
    await rejects(ok("plan.docx", DOCX, "floorplan"), 415);
    await rejects(ok("poster.svg", SVG, "image"), 415);
  });

  it("empty and oversized files", async () => {
    await rejects(validateUpload({ name: "a.png", type: "image/png", size: 0, arrayBuffer: async () => new ArrayBuffer(0) }, "logo"), 400);
    await rejects(validateUpload({ name: "big.png", type: "image/png", size: IMAGE_MAX_BYTES + 1, arrayBuffer: async () => new ArrayBuffer(0) }, "logo"), 413);
    await rejects(validateUpload({ name: "big.pdf", type: "application/pdf", size: DOCUMENT_MAX_BYTES + 1, arrayBuffer: async () => new ArrayBuffer(0) }, "resume"), 413);
  });

  it("PDF containing JavaScript", async () => {
    await rejects(ok("cv.pdf", PDF_WITH_JS, "resume"), 415, /scripts or embedded files/);
  });
});

describe("SVG hardening", () => {
  const wrap = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const cases: [string, string][] = [
    ["<script> element", wrap("<script>alert(1)</script>")],
    ["onload handler", '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'],
    ["onclick on a child, newline-separated", wrap('<rect\nonclick = "x()" width="1"/>')],
    ["javascript: URL", wrap('<a href="javascript:alert(1)"><rect/></a>')],
    ["external href", wrap('<image href="https://evil.example/x.png"/>')],
    ["xlink:href to a remote file", wrap('<use xlink:href="http://evil.example/a.svg#x"/>')],
    ["foreignObject", wrap("<foreignObject><div>hi</div></foreignObject>")],
    ["iframe", wrap('<iframe src="x"></iframe>')],
    ["XXE entity", '<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg">&x;</svg>'],
    ["external url() in style", wrap('<rect style="fill:url(http://evil.example/a)"/>')],
    ["@import in style", wrap("<style>@import 'x.css';</style>")],
  ];

  for (const [label, body] of cases) {
    it(`rejects ${label}`, async () => {
      await rejects(ok("logo.svg", body, "logo"), 415);
    });
  }

  it("allows same-document fragment references", async () => {
    const svg = wrap('<defs><linearGradient id="g"/></defs><rect fill="url(#g)"/><use href="#g"/>');
    assert.equal((await ok("logo.svg", svg, "logo")).ext, "svg");
  });

  it("rejects invalid UTF-8", async () => {
    await rejects(ok("logo.svg", Buffer.concat([Buffer.from("<svg>"), Buffer.from([0xff, 0xfe]), Buffer.from("</svg>")]), "logo"), 415);
  });
});

describe("safeOriginalName", () => {
  it("drops paths and control characters", () => {
    assert.equal(safeOriginalName("C:\\Users\\me\\cv.pdf"), "cv.pdf");
    // NUL is removed outright; a newline becomes a single space.
    assert.equal(safeOriginalName("a\u0000b\nc.pdf"), "ab c.pdf");
    assert.equal(safeOriginalName(""), "file");
    assert.equal(safeOriginalName("x".repeat(500)).length, 120);
  });
});
