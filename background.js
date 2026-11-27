const WORK_MINUTES = [15, 25, 35, 45];
const BREAK_MINUTES = [5, 10, 15, 25];

const QUOTES = [
  "The secret of getting ahead is getting started. - Mark Twain",
  "It always seems impossible until it's done. - Nelson Mandela",
  "Focus on being productive instead of busy. - Tim Ferriss",
  "Success is the sum of small efforts repeated day in and day out. - Robert Collier",
  "You don't have to be great to start, but you have to start to be great. - Zig Ziglar",
  "Little by little, a little becomes a lot. - Tanzanian proverb",
  "The only way to do great work is to love what you do. - Steve Jobs",
  "Believe you can and you're halfway there. - Theodore Roosevelt"
];

const BREAK_TIP =
  "Time out! Step away from the screen, stretch, and try a quick meditation:\n" +
  "- Breathe in for 4 seconds, hold for 4, breathe out for 6.\n" +
  "- Repeat five times while relaxing your shoulders and jaw.";

let workMinutes = WORK_MINUTES[0];
let breakMinutes = BREAK_MINUTES[0];
let workSession = true;
let running = false;
let remainingSeconds = workMinutes * 60;
let endsAt = 0;
let message = "";
let ticker = null;
let audioCtx = null;

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

function snapshot() {
  return {
    time: formatTime(remainingSeconds),
    message: message,
    running: running,
    workSession: workSession,
    workMinutes: workMinutes,
    breakMinutes: breakMinutes
  };
}

function updateBadge() {
  const text = running ? String(Math.ceil(remainingSeconds / 60)) : "";
  browser.browserAction.setBadgeText({ text: text });
  if (text) {
    browser.browserAction.setBadgeBackgroundColor({ color: workSession ? "#c0392b" : "#2980b9" });
  }
}

function broadcast() {
  updateBadge();
  const pending = browser.runtime.sendMessage({ type: "state", payload: snapshot() });
  if (pending && typeof pending.catch === "function") {
    pending.catch(function () {});
  }
}

function ensureAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    const resumed = audioCtx.resume();
    if (resumed && typeof resumed.catch === "function") {
      resumed.catch(function () {});
    }
  }
}

function playBong() {
  if (!audioCtx) return;
  try {
    const sampleRate = audioCtx.sampleRate;
    const duration = 2.5;
    const frames = Math.floor(sampleRate * duration);
    const buffer = audioCtx.createBuffer(1, frames, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < frames; i++) {
      const t = i / sampleRate;
      const envelope = Math.exp(-1.7 * t) * Math.min(1.0, t / 0.01);
      const tone =
        0.6 * Math.sin(2 * Math.PI * 392 * t) +
        0.3 * Math.sin(2 * Math.PI * 588 * t) +
        0.1 * Math.sin(2 * Math.PI * 784 * t);
      data[i] = tone * envelope * 0.35;
    }

    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(audioCtx.destination);
    source.start();
  } catch (e) {}
}

function notify(title, text) {
  browser.notifications.create({
    type: "basic",
    iconUrl: browser.runtime.getURL("icon.png"),
    title: title,
    message: text
  }).catch(function () {});
}

function stopTicker() {
  if (ticker !== null) {
    clearInterval(ticker);
    ticker = null;
  }
}

function startSession(work, minutes) {
  stopTicker();
  ensureAudio();
  workSession = work;
  remainingSeconds = minutes * 60;
  endsAt = Date.now() + remainingSeconds * 1000;
  running = true;
  message = work
    ? "Work session started.\n" + QUOTES[Math.floor(Math.random() * QUOTES.length)]
    : BREAK_TIP;
  ticker = setInterval(tick, 1000);
  broadcast();
}

function tick() {
  remainingSeconds = Math.ceil((endsAt - Date.now()) / 1000);
  if (remainingSeconds <= 0) {
    finish();
    return;
  }
  broadcast();
}

function finish() {
  stopTicker();
  running = false;
  remainingSeconds = 0;
  endsAt = 0;
  message = workSession
    ? "Work complete! Nice focus. Take a break and recharge."
    : "Break over. Ready for another round?";

  if (workSession) {
    playBong();
    notify("Work complete!", "Nice focus. Take a break and recharge.");
  } else {
    notify("Break over", "Ready for another round?");
  }
  broadcast();
}

function stopTimer() {
  stopTicker();
  running = false;
  endsAt = 0;
  remainingSeconds = workMinutes * 60;
  message = "";
  broadcast();
}

function setWorkMinutes(minutes) {
  workMinutes = minutes;
  if (!running) {
    remainingSeconds = workMinutes * 60;
  }
  broadcast();
}

function setBreakMinutes(minutes) {
  breakMinutes = minutes;
  message = BREAK_TIP;
  broadcast();
}

browser.runtime.onMessage.addListener(function (msg, sender) {
  if (!msg || typeof msg !== "object") return;
  if (sender && sender.id && sender.id !== browser.runtime.id) return;

  switch (msg.type) {
    case "getState":
      return Promise.resolve(snapshot());
    case "state":
      return;
    case "start": {
      const allowed = msg.work === true ? WORK_MINUTES : BREAK_MINUTES;
      if (allowed.indexOf(msg.minutes) !== -1) {
        startSession(msg.work === true, msg.minutes);
      }
      return;
    }
    case "reset":
    case "exit":
      stopTimer();
      return;
    case "setWorkMinutes":
      if (WORK_MINUTES.indexOf(msg.minutes) !== -1) {
        setWorkMinutes(msg.minutes);
      }
      return;
    case "setBreakMinutes":
      if (BREAK_MINUTES.indexOf(msg.minutes) !== -1) {
        setBreakMinutes(msg.minutes);
      }
      return;
  }
});

broadcast();
