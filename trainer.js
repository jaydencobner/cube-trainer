"use strict";

function initialiseTrainer(trainer) {
  const { cases } = trainer;
  const code = trainer.id.toUpperCase();
  byId("drill").hidden = false;
  byId("trainer-title").textContent = trainer.title;
  byId("prompt").textContent = trainer.prompt;
  byId("cases-heading").textContent = code + " cases";
  byId("question").textContent = "Which " + code + " case is this?";
  byId("legend").textContent = trainer.legend ?? "Other stickers";

  const colours = [
    { name: "White", fill: "#f3f5fa" }, { name: "Yellow", fill: "#ffda45" },
    { name: "Red", fill: "#f3545b" }, { name: "Orange", fill: "#ff9647" },
    { name: "Blue", fill: "#5798ff" }, { name: "Green", fill: "#56d78c" },
  ];
  const choose = (items) => items[Math.floor(Math.random() * items.length)];
  const stickers = Array.from({ length: 15 }, (_, index) => byId("path" + (3513 + index)));
  // Side colours in front, right, back, left order for each possible top.
  const rings = {
    White: [5,2,4,3], Yellow: [5,3,4,2],
    Green: [1,2,0,3], Blue: [1,3,0,2],
    Red: [5,1,4,0], Orange: [5,0,4,1],
  };

  const selectedColours = new Set(["White", "Yellow"]);
  const selectedCases = new Set(trainer.defaults ?? cases.map(c => c.name));
  const setup = byId("setup");
  const training = byId("training");
  const answers = byId("answers");
  const feedback = byId("feedback");
  const next = byId("next");
  let previewColour = colours[1];
  let activeRound;
  let answered = 0;
  let correct = 0;
  let audioContext;

  async function playFeedbackSound(matched) {
    if (!window.AudioContext) return;
    try {
      audioContext ??= new AudioContext();
      if (audioContext.state !== "running") await audioContext.resume();
      const start = audioContext.currentTime;
      const tones = matched
        ? [{ frequency: 740, offset: 0, duration: 0.16 }, { frequency: 988, offset: 0.08, duration: 0.20 }]
        : [{ frequency: 115, offset: 0, duration: 0.24 }];
      for (const { frequency, offset, duration } of tones) {
        const onset = start + offset;
        const end = onset + duration;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = matched ? "sine" : "sawtooth";
        oscillator.frequency.setValueAtTime(frequency, onset);
        gain.gain.setValueAtTime(0.001, onset);
        gain.gain.linearRampToValueAtTime(matched ? 0.14 : 0.09, onset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.addEventListener("ended", () => {
          oscillator.disconnect();
          gain.disconnect();
        }, { once: true });
        oscillator.start(onset);
        oscillator.stop(end);
      }
    } catch {
      // Visual feedback remains available if audio is blocked.
    }
  }

  const names = [
    "top front-left", "top front", "top front-right", "top left", "centre",
    "top right", "top back-left", "top back", "top back-right",
    "front left", "front edge", "front right", "right back", "right edge", "right front",
  ];

  function showCube(view, colour) {
    const active = new Set(trainer.fixed);
    if (!trainer.sides) view.forEach(i => active.add(i));
    const ring = rings[colour.name];
    const description = [];
    stickers.forEach((sticker, i) => {
      const side = trainer.sides?.indexOf(i) ?? -1;
      const paint = side >= 0 && ring ? colours[ring[view[side]]] : active.has(i) ? colour : null;
      sticker.style.fill = paint?.fill ?? "#565e71";
      if (paint) description.push(names[i] + " " + paint.name);
    });
    byId("active-colour").style.setProperty("--dot", colour.fill);
    byId("cube-description").textContent = description.join(", ");
  }

  function makeChoices(container, options, selection, onToggle) {
    options.forEach(({ name, fill }) => {
      const button = document.createElement("button");
      button.className = "choice";
      button.setAttribute("aria-pressed", selection.has(name));
      const icon = document.createElement("span");
      icon.className = fill ? "dot" : "tick";
      icon.setAttribute("aria-hidden", "true");
      if (fill) icon.style.setProperty("--dot", fill);
      button.append(icon, name);
      button.addEventListener("click", () => {
        const selected = !selection.has(name);
        if (selected) selection.add(name);
        else selection.delete(name);
        button.setAttribute("aria-pressed", selected);
        onToggle(name, selected);
        updateSetup();
      });
      container.append(button);
    });
  }

  function updateSetup() {
    byId("colour-count").textContent = selectedColours.size + " selected";
    byId("case-count").textContent = selectedCases.size + " selected";
    const ready = selectedColours.size >= 1 && selectedCases.size >= 2;
    byId("start").disabled = !ready;
    byId("start-hint").textContent = ready ? "Cases and colours are randomised." :
      "Select at least one colour and two cases.";
    showCube(trainer.preview ?? cases[1].views[0], previewColour);
  }

  function updateScore() {
    byId("score").textContent = correct + " / " + answered + " correct";
  }

  function showRound(message = "Choose a case.") {
    const pool = cases.filter(({ name }) => selectedCases.has(name));
    const colour = choose(colours.filter(({ name }) => selectedColours.has(name)));
    // A single-view case (e.g. four flipped edges) cannot rotate to a new view.
    const chosenCase = choose(pool.filter(c => c.views.length > 1 ||
      c.name !== activeRound?.name || colour !== activeRound.colour));
    const views = chosenCase.views.filter((view) =>
      activeRound?.name !== chosenCase.name || activeRound.colour !== colour || activeRound.view !== view
    );
    const view = choose(views);
    activeRound = { name: chosenCase.name, colour, view, answered: false };
    byId("stage-label").textContent = "Case " + (answered + 1);
    showCube(view, colour);
    answers.replaceChildren();
    pool.forEach(({ name }, index) => {
      const button = document.createElement("button");
      button.className = "answer";
      const key = document.createElement("kbd");
      key.textContent = index + 1;
      key.setAttribute("aria-hidden", "true");
      button.setAttribute("aria-keyshortcuts", index + 1);
      button.append(name, key);
      button.addEventListener("click", () => answer(name, button));
      answers.append(button);
    });
    feedback.className = message === "Choose a case." ? "feedback" : "feedback good";
    feedback.textContent = message;
    next.hidden = true;
    byId("question").focus();
  }

  function answer(name, clicked) {
    if (activeRound.answered) return;
    activeRound.answered = true;
    answered += 1;
    const matched = name === activeRound.name;
    void playFeedbackSound(matched);
    if (matched) {
      correct += 1;
      updateScore();
      showRound("Correct. " + name + ".");
      return;
    }
    updateScore();
    clicked.classList.add("incorrect");
    for (const button of answers.children) {
      if (button.firstChild.textContent === activeRound.name) button.classList.add("correct");
      button.disabled = true;
    }
    feedback.className = "feedback wrong";
    feedback.textContent = "The case was " + activeRound.name + ".";
    next.hidden = false;
    next.focus();
  }


  makeChoices(byId("colours"), colours, selectedColours, (name, selected) => {
    if (selected) previewColour = colours.find((colour) => colour.name === name);
    else if (previewColour.name === name) {
      previewColour = colours.find((colour) => selectedColours.has(colour.name)) ??
        { name: "Grey", fill: "#565e71" };
    }
  });
  makeChoices(byId("cases"), cases, selectedCases, () => {});
  updateSetup();

  byId("start").addEventListener("click", () => {
    answered = correct = 0;
    activeRound = undefined;
    setup.hidden = true;
    training.hidden = false;
    byId("score").hidden = false;
    updateScore();
    showRound();
  });
  next.addEventListener("click", () => showRound());
  byId("settings").addEventListener("click", () => {
    training.hidden = true;
    setup.hidden = false;
    byId("score").hidden = true;
    byId("stage-label").textContent = "Cube preview";
    updateSetup();
    byId("start").focus();
  });
  document.addEventListener("keydown", (event) => {
    if (training.hidden || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (/^[1-9]$/.test(event.key) && !activeRound.answered) {
      answers.children[Number(event.key) - 1]?.click();
    }
  });
}
