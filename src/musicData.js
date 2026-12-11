export function getTrackLyrics(track) {
  if (!track) return [];
  if (track.lyrics && track.lyrics.length) return track.lyrics;
  const title = (typeof track === 'string' ? track : track?.title) || 'Selected Track';
  const artist = track?.artist || 'Instrumental';
  return [
    { time: 0, text: '•••' },
    { time: 5, text: `Playing: ${typeof title === 'string' ? title.trim() : 'Selected Track'}` },
    { time: 10, text: `♪ ${typeof artist === 'string' ? artist.trim() : 'Instrumental'} ♪` },
  ];
}

export function getTrackPalette(track) {
  if (track && track.palette && track.palette.length === 6) {
    return track.palette;
  }
  return ['#5A2518', '#7F361F', '#A84F2B', '#27120C', '#BD683D', '#3F1A10'];
}
