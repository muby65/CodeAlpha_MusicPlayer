// The playlist: one object per song
const tracks = [
  { title: "Firefly Stream", artist: "Blue Lava", file: "audio/track-1.m4a", color: "#ff8a65" },
  { title: "Abnormal Circumstances", artist: "JHawk", file: "audio/track-2.mp3", color: "#6ec6ff" },
  { title: "Fantasy Choir", artist: "César da Rocha", file: "audio/track-3.m4a", color: "#ffd166" },
];

// Page elements
const audio = document.getElementById("audio");
const playButton = document.getElementById("play");
const prevButton = document.getElementById("prev");
const nextButton = document.getElementById("next");
const titleText = document.getElementById("title");
const artistText = document.getElementById("artist");
const seek = document.getElementById("seek");
const currentTimeText = document.getElementById("current-time");
const durationText = document.getElementById("duration");
const volumeSlider = document.getElementById("volume");
const volumeBox = document.querySelector(".volume");
const playlist = document.getElementById("playlist");
const playlistButtons = []; // filled when the list is built

let currentIndex = 0; // which song is loaded

/* ---------- Play and pause ---------- */

function playAudio() {
  audio.play().catch((error) => {
    // AbortError just means the user skipped before the song started
    if (error.name !== "AbortError") console.error("Playback failed:", error);
  });
}

function togglePlay() {
  if (audio.paused) {
    playAudio();
  } else {
    audio.pause();
  }
}

function updatePlayButton() {
  const isPlaying = !audio.paused;

  playButton.classList.toggle("is-playing", isPlaying);
  playButton.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
  document.querySelector(".player").classList.toggle("is-playing", isPlaying);
}

/* ---------- Changing songs ---------- */

function loadTrack(index) {
  // Wraps around: after the last song comes the first, and vice versa
  currentIndex = (index + tracks.length) % tracks.length;
  const track = tracks[currentIndex];

  titleText.textContent = track.title;
  artistText.textContent = track.artist;
  audio.src = track.file;
  document.documentElement.style.setProperty("--accent", track.color);

  durationText.textContent = "0:00"; // until the new length loads
  updateProgress();
  updatePlayButton();
  highlightTrack();
  updateMediaSession(track);
}

// step is 1 for next, -1 for previous
function changeTrack(step) {
  const wasPlaying = !audio.paused; // check before loading the new song
  loadTrack(currentIndex + step);
  if (wasPlaying) playAudio();
}

function playPrevious() {
  // Like most players: after 3 seconds, "previous" restarts the song
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
  } else {
    changeTrack(-1);
  }
}

/* ---------- Progress bar ---------- */

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

function showDuration() {
  seek.max = audio.duration;
  durationText.textContent = formatTime(audio.duration);
  updateProgress();
}

function updateProgress() {
  seek.value = audio.currentTime;
  currentTimeText.textContent = formatTime(audio.currentTime);
  seek.setAttribute("aria-valuetext", `${currentTimeText.textContent} of ${durationText.textContent}`);
}

function seekTo() {
  audio.currentTime = seek.value;
  updateProgress();
}

/* ---------- Volume ---------- */

function setVolume() {
  audio.volume = volumeSlider.value; // 0 is silent, 1 is full
  volumeSlider.setAttribute("aria-valuetext", `${Math.round(audio.volume * 100)}%`);
}

// iPhones don't let websites change the volume, so hide the slider there
function checkVolumeSupport() {
  const probe = new Audio();
  probe.volume = 0.5;

  // Wait a moment, then see if the value really stuck
  setTimeout(() => {
    if (probe.volume === 0.5) {
      setVolume();
    } else {
      volumeBox.remove();
    }
  }, 100);
}

checkVolumeSupport();

/* ---------- Playlist and autoplay ---------- */

// Mark the song that is currently loaded
function highlightTrack() {
  playlistButtons.forEach((button, index) => {
    button.setAttribute("aria-current", index === currentIndex);
  });
}

function selectTrack(index) {
  if (index === currentIndex) {
    togglePlay(); // clicking the current song plays or pauses it
  } else {
    loadTrack(index);
    playAudio();
  }
}

// Create one <li><button> for each song
function renderPlaylist() {
  tracks.forEach((track, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const title = document.createElement("span");
    const artist = document.createElement("span");

    button.type = "button";
    title.textContent = track.title;
    artist.textContent = track.artist;
    button.addEventListener("click", () => selectTrack(index));

    button.append(title, artist);
    item.append(button);
    playlist.append(item);
    playlistButtons.push(button);
  });

  highlightTrack();
}

// When a song ends, play the next one. Stop after the last.
function playNextAutomatically() {
  loadTrack(currentIndex + 1);
  if (currentIndex !== 0) playAudio(); // 0 means we wrapped to the start
}

/* ---------- Keyboard and media keys ---------- */

function handleKeyboard(event) {
  // Focused buttons and sliders keep their own keys,
  // and browser shortcuts (like Cmd + arrow) keep working
  if (event.target.closest("button, input") || event.metaKey || event.ctrlKey || event.altKey) return;

  if (event.code === "Space") {
    event.preventDefault(); // stop the page from scrolling
    if (!event.repeat) togglePlay(); // ignore a held-down key
  } else if (event.code === "ArrowRight") {
    audio.currentTime += 5;
  } else if (event.code === "ArrowLeft") {
    audio.currentTime -= 5;
  }
}

// Sends the song's details to the system's media controls
function updateMediaSession(track) {
  if (!("mediaSession" in navigator)) return; // unsupported browser

  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
  });
}

/* ---------- Events ---------- */

playButton.addEventListener("click", togglePlay);
nextButton.addEventListener("click", () => changeTrack(1));
prevButton.addEventListener("click", playPrevious);
seek.addEventListener("input", seekTo);
volumeSlider.addEventListener("input", setVolume);

audio.addEventListener("play", updatePlayButton);
audio.addEventListener("pause", updatePlayButton);
audio.addEventListener("loadedmetadata", showDuration);
audio.addEventListener("timeupdate", updateProgress);

if (audio.readyState >= 1) showDuration();

audio.addEventListener("ended", playNextAutomatically);
renderPlaylist();

document.addEventListener("keydown", handleKeyboard);
updateMediaSession(tracks[currentIndex]); // details for the first song

if ("mediaSession" in navigator) {
  navigator.mediaSession.setActionHandler("previoustrack", playPrevious);
  navigator.mediaSession.setActionHandler("nexttrack", () => changeTrack(1));
}
