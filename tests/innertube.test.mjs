import test from 'node:test';
import assert from 'node:assert/strict';
import {
  InnerTubeError,
  parseInnerTubeSearchResponse,
  searchInnerTube,
} from '../src/services/innertubeClient.js';

test('parseInnerTubeSearchResponse extracts songs, artists, and albums', () => {
  const mockJson = {
    contents: {
      tabbedSearchResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                sectionListRenderer: {
                  contents: [
                    {
                      musicShelfRenderer: {
                        contents: [
                          {
                            musicResponsiveListItemRenderer: {
                              playlistItemData: { videoId: 'vid123' },
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Midnight Track' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Song • Nova Artist • 3:42' }] },
                                  },
                                },
                              ],
                            },
                          },
                          {
                            musicResponsiveListItemRenderer: {
                              navigationEndpoint: {
                                browseEndpoint: {
                                  browseId: 'UCartist1',
                                  browseEndpointContextSupportedConfigs: {
                                    browseEndpointContextMusicConfig: {
                                      pageType: 'MUSIC_PAGE_TYPE_ARTIST',
                                    },
                                  },
                                },
                              },
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Nova Artist' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Artist • 1M listeners' }] },
                                  },
                                },
                              ],
                            },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    },
  };

  const parsed = parseInnerTubeSearchResponse(mockJson);
  assert.equal(parsed.songs.length, 1);
  assert.equal(parsed.songs[0].videoId, 'vid123');
  assert.equal(parsed.songs[0].title, 'Midnight Track');
  assert.equal(parsed.songs[0].artist, 'Nova Artist');
  assert.equal(parsed.artists.length, 1);
  assert.equal(parsed.artists[0].id, 'UCartist1');
});

test('parseInnerTubeSearchResponse extracts items from itemSectionRenderer sections', () => {
  const mockJson = {
    contents: {
      tabbedSearchResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                sectionListRenderer: {
                  contents: [
                    {
                      itemSectionRenderer: {
                        contents: [
                          {
                            musicResponsiveListItemRenderer: {
                              playlistItemData: { videoId: 'vid999' },
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Night Drive' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Song • Synthwave • 4:05' }] },
                                  },
                                },
                              ],
                            },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    },
  };

  const parsed = parseInnerTubeSearchResponse(mockJson);
  assert.equal(parsed.songs.length, 1);
  assert.equal(parsed.songs[0].videoId, 'vid999');
  assert.equal(parsed.songs[0].title, 'Night Drive');
});

test('searchInnerTube calls InnerTube directly from browser and never proxies via /api/music/search', async () => {
  const originalFetch = globalThis.fetch;
  let calledUrl = '';
  globalThis.fetch = async (url) => {
    calledUrl = String(url);
    return new Response(JSON.stringify({ contents: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const res = await searchInnerTube('lofi beats');
    assert.ok(calledUrl.startsWith('https://music.youtube.com/youtubei/v1/search'));
    assert.ok(!calledUrl.includes('/api/music/search'));
    assert.deepEqual(res.songs, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('searchInnerTube classifies HTTP 429 rate limits and CORS/network blocks', async () => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async () => new Response('Too Many Requests', { status: 429 });
  try {
    await assert.rejects(
      () => searchInnerTube('test'),
      (err) => err instanceof InnerTubeError && err.code === 'RATE_LIMITED',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  try {
    await assert.rejects(
      () => searchInnerTube('test'),
      (err) => err instanceof InnerTubeError && err.code === 'CORS_OR_NETWORK',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('searchInnerTube fails over across multiple proxy URLs when primary returns 429', async () => {
  const originalFetch = globalThis.fetch;
  const called = [];

  globalThis.fetch = async (url) => {
    called.push(String(url));
    if (String(url).startsWith('https://primary.example')) {
      return new Response('Too Many Requests', { status: 429 });
    }
    return new Response(JSON.stringify({ contents: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const res = await searchInnerTube('lofi', {
      baseUrls: [
        'https://primary.example/youtubei/v1',
        'https://backup.example/youtubei/v1',
      ],
    });
    assert.equal(called.length, 2);
    assert.ok(called[0].startsWith('https://primary.example/youtubei/v1/search'));
    assert.ok(called[1].startsWith('https://backup.example/youtubei/v1/search'));
    assert.deepEqual(res.songs, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
