const timeEl = document.getElementById("time");
const messageEl = document.getElementById("message");
const workSelect = document.getElementById("work-minutes");
const breakSelect = document.getElementById("break-minutes");

function render(state) {
  timeEl.textContent = state.time;
  messageEl.textContent = state.message || "";
  if (workSelect.value !== String(state.workMinutes)) {
    workSelect.value = String(state.workMinutes);
  }
  if (breakSelect.value !== String(state.breakMinutes)) {
    breakSelect.value = String(state.breakMinutes);
  }
}

browser.runtime.sendMessage({ type: "getState" }).then(render).catch(function () {});

browser.runtime.onMessage.addListener(function (msg) {
  if (msg && msg.type === "state") {
    render(msg.payload);
  }
});

document.getElementById("start-work").addEventListener("click", function () {
  browser.runtime.sendMessage({
    type: "start",
    work: true,
    minutes: Number(workSelect.value)
  }).catch(function () {});
});

document.getElementById("start-break").addEventListener("click", function () {
  browser.runtime.sendMessage({
    type: "start",
    work: false,
    minutes: Number(breakSelect.value)
  }).catch(function () {});
});

workSelect.addEventListener("change", function () {
  browser.runtime.sendMessage({
    type: "setWorkMinutes",
    minutes: Number(workSelect.value)
  }).catch(function () {});
});

breakSelect.addEventListener("change", function () {
  browser.runtime.sendMessage({
    type: "setBreakMinutes",
    minutes: Number(breakSelect.value)
  }).catch(function () {});
});

document.getElementById("reset").addEventListener("click", function () {
  browser.runtime.sendMessage({ type: "reset" }).catch(function () {});
});

document.getElementById("exit").addEventListener("click", function () {
  browser.runtime.sendMessage({ type: "exit" }).then(
    function () { window.close(); },
    function () { window.close(); }
  );
});
