import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAuthHeaders,
  fetchFavorites,
  fetchHistory,
  fetchPlaylists,
  fetchRecommendations,
  fetchSearchHistory,
  recordSearchHistory,
  fetchExplore,
  fetchHomeFeed,
  fetchUpNext,
  fetchArtistDetails,
  fetchAlbumDetails,
  prefetchTrack,
} from '../src/services/api.js';

function withMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  return () => {
    globalThis.localStorage = prev;
  };
}

test('getAuthHeaders sends JWT only when stored and never sends x-user-id', () => {
  const restore = withMockStorage();
  try {
    assert.deepEqual(getAuthHeaders(), {});
    globalThis.localStorage.setItem('bitchord_auth_token', 'jwt-123');
    const headers = getAuthHeaders();
    assert.equal(headers.Authorization, 'Bearer jwt-123');
    assert.equal('x-user-id' in headers, false);
  } finally {
    restore();
  }
});

test('protected calls are skipped when logged out', async () => {
  const restore = withMockStorage();
  const prevFetch = globalThis.fetch;
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    return new Response('{}', { status: 200 });
  };

  try {
    assert.deepEqual(await fetchFavorites(), []);
    assert.deepEqual(await fetchHistory(), []);
    assert.deepEqual(await fetchPlaylists(), []);
    assert.deepEqual(await fetchSearchHistory(), []);
    assert.equal(await recordSearchHistory({ query: 'ambient' }), null);
    const recs = await fetchRecommendations();
    assert.deepEqual(recs.recommendations, []);
    assert.equal(fetchCount, 0);
  } finally {
    globalThis.fetch = prevFetch;
    restore();
  }
});

test('discovery and catalog helpers use browser-side InnerTube and never hit disabled backend routes', async () => {
  const prevFetch = globalThis.fetch;
  const calledUrls = [];

  const mockInnerTubePayload = {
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
                              playlistItemData: { videoId: 'vid-abc' },
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Skyline' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Song • Echo Band • 3:20' }] },
                                  },
                                },
                              ],
                            },
                          },
                          {
                            musicResponsiveListItemRenderer: {
                              navigationEndpoint: {
                                browseEndpoint: {
                                  browseId: 'UCecho',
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
                                    text: { runs: [{ text: 'Echo Band' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Artist • 500K listeners' }] },
                                  },
                                },
                              ],
                            },
                          },
                          {
                            musicResponsiveListItemRenderer: {
                              navigationEndpoint: {
                                browseEndpoint: {
                                  browseId: 'MPREb_album1',
                                  browseEndpointContextSupportedConfigs: {
                                    browseEndpointContextMusicConfig: {
                                      pageType: 'MUSIC_PAGE_TYPE_ALBUM',
                                    },
                                  },
                                },
                              },
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Echoes LP' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Album • Echo Band • 2025' }] },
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

  globalThis.fetch = async (url) => {
    const u = String(url);
    calledUrls.push(u);
    if (u.startsWith('https://musicserver.niteshxe.dev/')) {
      return new Response('Primary Unavailable', { status: 503 });
    }
    return new Response(JSON.stringify(mockInnerTubePayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    prefetchTrack('vid-abc');
    const explore = await fetchExplore();
    assert.ok(explore.bestNewSongs.length > 0);
    assert.ok(explore.newThisWeek.length > 0);

    const home = await fetchHomeFeed(1);
    assert.ok(home.quickPicks.length > 0);
    assert.ok(home.sections.length > 0);

    const upNext = await fetchUpNext('other-vid');
    assert.ok(upNext.length > 0);

    const artist = await fetchArtistDetails('UCecho');
    assert.equal(artist.name, 'Echo Band');
    assert.ok(artist.topSongs.length > 0);

    const album = await fetchAlbumDetails('MPREb_album1');
    assert.equal(album.title, 'Echoes LP');
    assert.ok(album.tracks.length > 0);

    const fallbackUrls = calledUrls.filter((u) => !u.startsWith('https://musicserver.niteshxe.dev/'));
    assert.ok(fallbackUrls.length > 0);
    for (const url of fallbackUrls) {
      assert.ok(
        url.startsWith('https://music.youtube.com/youtubei/v1/search') ||
          url.startsWith('https://music.youtube.com/youtubei/v1/browse'),
      );
      assert.ok(!url.startsWith('/api/music/'));
    }
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test('fetchRecommendations enriches DB topArtists signals via InnerTube proxy search', async () => {
  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  globalThis.localStorage = {
    getItem: (k) => (k === 'bitchord_auth_token' ? 'jwt-xyz' : null),
    setItem: () => {},
    removeItem: () => {},
  };

  const calledUrls = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    calledUrls.push(u);
    if (u.includes('/music/recommendations')) {
      return new Response(
        JSON.stringify({
          isColdStart: false,
          signals: { topArtists: ['Daft Punk'] },
          recommendations: [
            { id: 'db1', videoId: 'db1', title: 'Stored Track', artist: 'Daft Punk', durationSecs: 210 },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(
      JSON.stringify({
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
                                  playlistItemData: { videoId: 'proxy1' },
                                  flexColumns: [
                                    {
                                      musicResponsiveListItemFlexColumnRenderer: {
                                        text: { runs: [{ text: 'Instant Crush' }] },
                                      },
                                    },
                                    {
                                      musicResponsiveListItemFlexColumnRenderer: {
                                        text: { runs: [{ text: 'Song • Daft Punk • 5:37' }] },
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
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  try {
    const res = await fetchRecommendations(10);
    assert.equal(res.recommendations.length, 2);
    assert.equal(res.recommendations[0].videoId, 'db1');
    assert.equal(res.recommendations[1].videoId, 'proxy1');
    assert.equal(res.recommendations[1].reason, 'Inspired by Daft Punk');
    assert.ok(calledUrls.some((u) => u.includes('/youtubei/v1/search')));
  } finally {
    globalThis.fetch = prevFetch;
    globalThis.localStorage = prevStorage;
  }
});
