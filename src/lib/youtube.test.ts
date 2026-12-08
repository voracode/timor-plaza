import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { youtubeEmbedUrl, youtubeId, youtubeSearchUrl } from "./youtube";

const ID = "dQw4w9WgXcQ";

describe("youtubeId", () => {
  it("understands the common URL shapes", () => {
    for (const url of [
      `https://www.youtube.com/watch?v=${ID}`,
      `https://youtube.com/watch?v=${ID}&t=30s`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://youtu.be/${ID}`,
      `https://youtu.be/${ID}?si=abc`,
      `https://www.youtube.com/embed/${ID}`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://www.youtube-nocookie.com/embed/${ID}`,
      ID,
      `  ${ID}  `,
    ]) {
      assert.equal(youtubeId(url), ID, url);
    }
  });

  it("rejects everything else, including look-alike hosts and script URLs", () => {
    for (const input of [
      "",
      null,
      undefined,
      "not a url",
      "https://evil.example/watch?v=" + ID,
      "https://youtube.com.evil.example/watch?v=" + ID,
      "javascript:alert(1)",
      "https://www.youtube.com/watch?v=short",
      "https://www.youtube.com/watch?v=" + ID + "<script>",
      "https://www.youtube.com/channel/UC1234567890",
      "https://vimeo.com/123456789",
    ]) {
      assert.equal(youtubeId(input as string), null, String(input));
    }
  });
});

describe("url builders", () => {
  it("builds privacy-friendly embed and search URLs", () => {
    assert.equal(youtubeEmbedUrl(ID), `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0`);
    assert.equal(youtubeSearchUrl("Jape Group International – About us"), "https://www.youtube.com/results?search_query=Jape%20Group%20International%20%E2%80%93%20About%20us");
  });
});
