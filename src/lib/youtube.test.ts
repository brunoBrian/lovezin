import { describe, expect, it } from "vitest";
import {
  getYoutubeEmbedUrl,
  getYoutubeThumbnailUrl,
  parseYoutubeVideoId,
} from "./youtube";

describe("parseYoutubeVideoId", () => {
  it("accepts standard youtube.com/watch?v=... URLs", () => {
    expect(
      parseYoutubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    ).toBe("dQw4w9WgXcQ");
    expect(
      parseYoutubeVideoId(
        "https://youtube.com/watch?v=abc_123-XYZ&t=42s&list=PL123"
      )
    ).toBe("abc_123-XYZ");
    expect(
      parseYoutubeVideoId("https://m.youtube.com/watch?v=dQw4w9WgXcQ")
    ).toBe("dQw4w9WgXcQ");
    expect(
      parseYoutubeVideoId("https://music.youtube.com/watch?v=dQw4w9WgXcQ")
    ).toBe("dQw4w9WgXcQ");
  });

  it("accepts youtu.be/... short URLs", () => {
    expect(parseYoutubeVideoId("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ"
    );
    expect(parseYoutubeVideoId("https://youtu.be/dQw4w9WgXcQ?si=abcdef")).toBe(
      "dQw4w9WgXcQ"
    );
  });

  it("accepts youtube.com/shorts/... and /embed/... URLs", () => {
    expect(
      parseYoutubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")
    ).toBe("dQw4w9WgXcQ");
    expect(
      parseYoutubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ?feature=share")
    ).toBe("dQw4w9WgXcQ");
    expect(
      parseYoutubeVideoId("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")
    ).toBe("dQw4w9WgXcQ");
  });

  it("rejects Spotify, non-YouTube domains, javascript: URLs, and random strings", () => {
    expect(
      parseYoutubeVideoId("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT")
    ).toBeNull();
    expect(parseYoutubeVideoId("javascript:alert(1)")).toBeNull();
    expect(
      parseYoutubeVideoId("data:text/html,<script>alert(1)</script>")
    ).toBeNull();
    expect(parseYoutubeVideoId("not a url at all")).toBeNull();
    expect(parseYoutubeVideoId("")).toBeNull();
    expect(
      parseYoutubeVideoId("https://evil-youtube.com/watch?v=dQw4w9WgXcQ")
    ).toBeNull();
    expect(
      parseYoutubeVideoId("https://www.youtube.com/watch?v=short")
    ).toBeNull();
    expect(
      parseYoutubeVideoId("https://www.youtube.com/channel/UC1234567890")
    ).toBeNull();
  });

  it("builds privacy-enhanced embed and thumbnail URLs", () => {
    expect(getYoutubeEmbedUrl("dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0"
    );
    expect(getYoutubeThumbnailUrl("dQw4w9WgXcQ")).toBe(
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    );
  });
});
