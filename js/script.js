const opening = document.querySelector("#opening");
const invitation = document.querySelector("#invitation");
const openButton = document.querySelector("#openInvitation");
const song = document.querySelector("#partySong");
const songButton = document.querySelector("#songButton");
const songStatus = document.querySelector("#songStatus");
const seek = document.querySelector("#songSeek");
const elapsedLabel = document.querySelector("#songElapsed");
const durationLabel = document.querySelector("#songDuration");
const musicFloat = document.querySelector("#musicFloat");
const fallbackDuration = 253;

function formatTime(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function trackDuration() {
  return Number.isFinite(song.duration) && song.duration > 0 ? song.duration : fallbackDuration;
}

function updateSongLine() {
  const duration = trackDuration();
  if (Number.isFinite(song.duration) && song.duration > 0) {
    seek.max = String(Math.floor(duration));
    durationLabel.textContent = formatTime(duration);
  }
  if (document.activeElement !== seek) {
    seek.value = String(Math.min(duration, Math.floor(song.currentTime || 0)));
  }
  elapsedLabel.textContent = formatTime(song.currentTime || 0);
  const percent = duration ? Math.min(100, (Number(seek.value) / duration) * 100) : 0;
  seek.style.setProperty("--progress", percent + "%");
}

function syncPlaybackState() {
  const playing = !song.paused && !song.ended;
  songButton.classList.toggle("is-playing", playing);
  songButton.setAttribute("aria-label", playing ? "Pausar canción" : "Reproducir canción");
  songButton.querySelector(".song-icon").textContent = playing ? "Ⅱ" : "▶";
  musicFloat.hidden = !playing;
  musicFloat.setAttribute("aria-label", playing ? "Pausar canción" : "Reproducir canción");
}

function startSong() {
  const request = song.play();
  if (request && typeof request.then === "function") {
    request.then(() => {
      songStatus.textContent = "Reproduciendo la canción";
      syncPlaybackState();
    }).catch(() => {
      songStatus.textContent = "Toca reproducir para escuchar la canción";
      syncPlaybackState();
    });
  }
}

song.addEventListener("play", syncPlaybackState);
song.addEventListener("pause", syncPlaybackState);
song.addEventListener("ended", () => {
  songStatus.textContent = "La canción terminó";
  syncPlaybackState();
  updateSongLine();
});
song.addEventListener("loadedmetadata", updateSongLine);
song.addEventListener("timeupdate", updateSongLine);

// Se intenta iniciar al cargar; si el navegador bloquea el sonido, se reintenta al abrir el sobre.
window.addEventListener("load", startSong, { once: true });
const wait = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

openButton.addEventListener("click", async () => {
  if (openButton.disabled) return;
  if (song.paused) startSong();
  openButton.disabled = true;
  opening.classList.add("is-opening");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sequence = reducedMotion
    ? { flap: 380, letter: 620, card: 360, expansion: 920 }
    : { flap: 560, letter: 1260, card: 620, expansion: 1680 };

  // El sobre se abre primero; luego la tarjeta aparece centrada y crece en una sola toma.
  await wait(sequence.flap);
  opening.classList.add("is-letter-rising");
  await wait(sequence.letter);

  // La portada termina antes de que entre la tarjeta: nunca quedan dos escenas encima.
  opening.hidden = true;
  opening.classList.remove("is-opening", "is-letter-rising", "is-closing");
  invitation.hidden = false;
  invitation.classList.add("is-transitioning");
  void invitation.offsetWidth;
  await nextFrame();
  invitation.classList.add("is-visible");

  await wait(sequence.card);
  invitation.classList.add("is-expanding");
  await wait(sequence.expansion);

  // La tarjeta expandida vuelve al flujo normal en el mismo cuadro, sin salto.
  invitation.classList.remove("is-transitioning", "is-expanding");

  invitation.querySelectorAll(".gallery").forEach((gallery) => {
    const track = gallery.querySelector(".gallery-track");
    const dots = [...gallery.querySelectorAll(".dot")];
    const middleIndex = Math.floor(track.children.length / 2);
    const slide = track.children[middleIndex];
    if (!slide) return;
    const trackLeft = track.getBoundingClientRect().left;
    const slideLeft = slide.getBoundingClientRect().left - trackLeft + track.scrollLeft;
    track.scrollLeft = slideLeft - (track.clientWidth - slide.clientWidth) / 2;
    dots.forEach((dot, index) => dot.classList.toggle("active", index === middleIndex));
  });

  if (!reducedMotion && "IntersectionObserver" in window) {
    const revealTargets = invitation.querySelectorAll(".section, footer");
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove("reveal-pending");
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -7% 0px", threshold: 0.12 });
    revealTargets.forEach((target) => {
      target.classList.add("reveal-pending");
      revealObserver.observe(target);
    });
  }
});

songButton.addEventListener("click", () => {
  if (song.paused) startSong();
  else song.pause();
});
musicFloat.addEventListener("click", () => {
  if (song.paused) startSong();
  else song.pause();
});
seek.addEventListener("input", () => {
  elapsedLabel.textContent = formatTime(seek.value);
  seek.style.setProperty("--progress", (Number(seek.value) / trackDuration() * 100) + "%");
});
seek.addEventListener("change", () => {
  if (Number.isFinite(song.duration) && song.duration > 0) song.currentTime = Number(seek.value);
  updateSongLine();
});

for (const gallery of document.querySelectorAll(".gallery")) {
  const track = gallery.querySelector(".gallery-track");
  const dots = [...gallery.querySelectorAll(".dot")];
  dots.forEach((dot) => dot.addEventListener("click", () => {
    const slide = track.children[Number(dot.dataset.slide)];
    const slideLeft = slide.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
    const scrollLeft = slideLeft - (track.clientWidth - slide.clientWidth) / 2;
    track.scrollTo({ left: scrollLeft, behavior: "smooth" });
  }));
  track.addEventListener("scroll", () => {
    const center = track.getBoundingClientRect().left + track.clientWidth / 2;
    let best = 0;
    let distance = Infinity;
    [...track.children].forEach((slide, index) => {
      const rect = slide.getBoundingClientRect();
      const delta = Math.abs(rect.left + rect.width / 2 - center);
      if (delta < distance) { best = index; distance = delta; }
    });
    dots.forEach((dot, index) => dot.classList.toggle("active", index === best));
  }, { passive: true });
}

const party = new Date("2027-05-22T18:00:00-05:00");
function tick() {
  let left = party.getTime() - Date.now();
  if (left <= 0) {
    document.querySelector("#count-title").textContent = "¡Llegó el gran día!";
    document.querySelector(".zone").textContent = "Hoy celebramos juntos";
    left = 0;
  }
  const seconds = Math.floor(left / 1000);
  document.querySelector("#days").textContent = String(Math.floor(seconds / 86400)).padStart(3, "0");
  document.querySelector("#hours").textContent = String(Math.floor(seconds % 86400 / 3600)).padStart(2, "0");
  document.querySelector("#minutes").textContent = String(Math.floor(seconds % 3600 / 60)).padStart(2, "0");
  document.querySelector("#seconds").textContent = String(seconds % 60).padStart(2, "0");
}
tick();
setInterval(tick, 1000);

const confirmButton = document.querySelector("#confirmRsvp");
const thanksDialog = document.querySelector("#thanksDialog");
function closeThanks() {
  if (typeof thanksDialog.close === "function" && thanksDialog.open) thanksDialog.close();
  else thanksDialog.removeAttribute("open");
}
confirmButton.addEventListener("click", () => {
  if (typeof thanksDialog.showModal === "function") thanksDialog.showModal();
  else thanksDialog.setAttribute("open", "");
});
document.querySelector("#closeThanks").addEventListener("click", closeThanks);
thanksDialog.addEventListener("click", (event) => {
  if (event.target === thanksDialog) closeThanks();
});
